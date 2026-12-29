import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { maskName } from "@/lib/crypto";
import { limit, clientIp } from "@/lib/ratelimit";
import { handleError } from "@/lib/rbac";
import { CERT_NUMBER, kedaluwarsa } from "@/lib/certificates";
import { Certificate } from "@/models/Itp";
import { User } from "@/models/User";

export const dynamic = "force-dynamic";

/** Verifikasi publik (tujuan QR). Hanya data minimum tanpa NIK/kontak. Nama lengkap tampil untuk sertifikat resmi; nama di laporan latihan tetap disamarkan. Skor mengikuti pilihan pemiliknya. */
export async function GET(req: Request, { params }: { params: { number: string } }) {
  try {
    await limit("verifyIp", clientIp(req));
    if (!CERT_NUMBER.test(params.number)) return NextResponse.json({ valid: false }, { status: 404 });
    await connectDB();
    const c = await Certificate.findOne({ number: params.number }).lean();
    if (!c) return NextResponse.json({ valid: false }, { status: 404 });
    const d = (c.data ?? {}) as { name?: string; scores?: { total?: number } };
    const name = d.name ?? (await User.findById(c.userId).select("name").lean())?.name ?? "";
    return NextResponse.json({
      valid: true, type: c.type, number: c.number, issuedAt: c.issuedAt, validUntil: c.validUntil ?? null, expired: kedaluwarsa(c.validUntil), holder: name ? (c.type === "itp" ? name : maskName(name)) : null, total: c.showScore === false ? null : d.scores?.total ?? null,
      official: c.type === "itp", note: c.type === "itp" ? "Official score from the test organizer." : "A practice report from a simulation test, not an official certificate.",
    });
  } catch (e) {
    return handleError(e);
  }
}
