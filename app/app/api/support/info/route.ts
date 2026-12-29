import { NextResponse } from "next/server";
import { programRules } from "@/lib/config";
import { handleError } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/** Janji waktu balasan di Bantuan (keputusan K-09). Kosong = tidak menjanjikan apa pun. */
export async function GET() {
  try { return NextResponse.json({ reply: (await programRules()).helpReplyText.trim() }); } catch (e) { return handleError(e); }
}
