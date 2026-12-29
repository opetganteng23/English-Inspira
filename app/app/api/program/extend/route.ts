import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { createTicket } from "@/lib/support";
import { notify } from "@/lib/notify";
import { audit } from "@/lib/audit";
import { User } from "@/models/User";
import { Institution } from "@/models/Institution";

/** Minta perpanjangan akses (L-15). Diteruskan ke admin institusi dan admin pusat; cukup sekali dalam 7 hari. */
export async function POST() {
  try {
    const me = await requireRole(["participant"], { allowEnded: true });
    await connectDB();
    const claimed = await User.updateOne({ _id: me._id, $or: [{ extensionAskedAt: null }, { extensionAskedAt: { $lt: new Date(Date.now() - 7 * 86_400_000) } }] }, { $set: { extensionAskedAt: new Date() } });
    if (!claimed.modifiedCount) throw new HttpError(409, "Permintaan Anda sudah dikirim. Kabarnya akan masuk ke email Anda.");
    const inst = me.institutionId ? await Institution.findById(me.institutionId).select("name").lean() : null;
    await createTicket({ userId: me._id, role: me.role, institutionId: me.institutionId ?? null, name: me.name || me.email, email: me.email, category: "account", body: `Permintaan perpanjangan akses${inst ? ` untuk peserta ${inst.name}` : ""}. (Access extension request)`, page: "/akses" });
    if (inst) for (const a of await User.find({ role: "inst_admin", institutionId: inst._id, status: "active" }).select("_id").lean()) await notify(a._id, "access_request", { title: `Access extension requested: ${me.name || me.email}`, body: "Contact the English Inspira AI administrator to extend this participant's access." }, `${me._id}:${new Date().toISOString().slice(0, 10)}`);
    await audit(me._id, "access.extension_request", String(me._id));
    return NextResponse.json({ ok: true });
  } catch (e) { return handleError(e); }
}
