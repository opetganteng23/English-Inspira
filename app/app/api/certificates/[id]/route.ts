import { NextResponse } from "next/server";
import { isValidObjectId } from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { Certificate } from "@/models/Itp";

const schema = z.object({ showScore: z.boolean() });

/** Pilihan pemilik: tampilkan skor di tautan, pratinjau, dan teks berbagi. PDF selalu memuat skor. */
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireRole(["participant"], { allowEnded: true });
    const p = schema.safeParse(await req.json().catch(() => ({})));
    if (!p.success || !isValidObjectId(params.id)) throw new HttpError(400, "Pilihan ini belum bisa disimpan. Coba lagi.");
    await connectDB();
    const c = await Certificate.findOne({ _id: params.id, userId: user._id, type: "itp" });
    if (!c) throw new HttpError(404, "Sertifikat ini tidak ditemukan.");
    c.showScore = p.data.showScore; await c.save();
    return NextResponse.json({ ok: true, showScore: c.showScore !== false });
  } catch (e) { return handleError(e); }
}
