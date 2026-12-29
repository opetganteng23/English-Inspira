import { NextResponse } from "next/server";
import { isReleased, exemptFromDelay } from "@/lib/attempt-release";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { loadAttempt, ensureReleased } from "@/lib/attempts";
import { hasilPeserta } from "@/lib/hasil";

export const dynamic = "force-dynamic";

/** Hasil tes untuk halaman peserta. Hasil yang ditahan tidak pernah memuat skor (A-08). */
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const user = await requireRole(["participant", "admin"], { allowEnded: true });
    const { attempt } = await loadAttempt(params.id, user);
    if (attempt.status !== "submitted") throw new HttpError(409, "Tes ini belum selesai.");
    if (!exemptFromDelay(user) && !isReleased(attempt)) return NextResponse.json({ error: "Hasil tes ini belum diumumkan." }, { status: 423 });
    await ensureReleased(attempt);
    return NextResponse.json(await hasilPeserta(attempt.toObject()));
  } catch (e) { return handleError(e); }
}
