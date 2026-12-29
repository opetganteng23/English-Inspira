import { NextResponse } from "next/server";
import { requireRole, handleError } from "@/lib/rbac";
import { programFor } from "@/lib/program";

export const dynamic = "force-dynamic";

/** Status program peserta: satu sumber untuk semua halaman (buku handoff 3.3). */
export async function GET() {
  try {
    const me = await requireRole(["participant", "admin"], { allowEnded: true });
    return NextResponse.json(await programFor(me._id, { ended: me.accessEnded }));
  } catch (e) { return handleError(e); }
}
