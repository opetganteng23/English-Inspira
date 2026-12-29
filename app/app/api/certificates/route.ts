import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireRole, handleError } from "@/lib/rbac";
import { programRules } from "@/lib/config";
import { Certificate } from "@/models/Itp";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireRole(["participant", "admin", "inst_admin"], { allowEnded: true });
    await connectDB();
    const list = await Certificate.find({ userId: user._id }).sort({ issuedAt: -1 }).lean();
    const penerbit = (await programRules()).certificateIssuer || "English Inspira";
    return NextResponse.json({
      certificates: list.map((c) => ({ id: String(c._id), type: c.type, number: c.number, issuedAt: c.issuedAt, issuer: c.issuer || penerbit, validUntil: c.validUntil ?? null, data: c.data, showScore: c.showScore !== false, verifyUrl: `/verify/${c.number}`, officialFile: c.officialFile?.fileId ? { name: c.officialFile.name, mime: c.officialFile.mime, size: c.officialFile.size, uploadedAt: c.officialFile.uploadedAt } : null })),
    });
  } catch (e) {
    return handleError(e);
  }
}
