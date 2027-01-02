import { NextResponse } from "next/server";
import { z } from "zod";
import { zodMessage } from "@/lib/zod-message";
import { connectDB } from "@/lib/db";
import { requireRole, handleError, HttpError } from "@/lib/rbac";
import { audit } from "@/lib/audit";
import { disableMember, enableMember, issueInvitation } from "@/lib/participants";
import { User } from "@/models/User";
import { Institution } from "@/models/Institution";

export const dynamic = "force-dynamic";

const input = z.object({
  ids: z.array(z.string().regex(/^[0-9a-f]{24}$/)).min(1, "Choose at least one participant").max(200, "Maximum 200 participants at once"),
  action: z.enum(["resend_invitation", "disable", "enable"]),
  reason: z.string().trim().max(300).optional(),
});

/** Aksi atas banyak peserta sekaligus. Aturannya sama dengan aksi satuan; baris yang tidak memenuhi syarat dilewati dan dilaporkan. Tidak ada hapus massal. */
export async function POST(req: Request) {
  try {
    const admin = await requireRole(["admin"]);
    const b = input.parse(await req.json());
    await connectDB();
    const users = await User.find({ _id: { $in: b.ids }, role: "participant", deletedAt: { $exists: false } });
    const insts = new Map((await Institution.find({ _id: { $in: users.map((u) => u.institutionId).filter((x): x is NonNullable<typeof x> => !!x) } }).select("name").lean()).map((i) => [String(i._id), i]));
    let done = 0;
    const skipped: { email: string; reason: string }[] = [];
    for (const u of users) {
      try {
        if (b.action === "resend_invitation") {
          if (u.status !== "invited") throw new HttpError(409, u.status === "disabled" ? "The account is inactive" : "The participant is already active");
          const inst = insts.get(String(u.institutionId));
          if (!inst) throw new HttpError(409, "Institution not found");
          await issueInvitation(u, inst, admin._id);
          await audit(admin._id, "invitation.resend", String(u._id), { bulk: true });
        } else if (b.action === "disable") {
          if (u.status === "disabled") throw new HttpError(409, "Already inactive");
          await disableMember(u._id);
          await audit(admin._id, "participant.disable", String(u._id), { bulk: true, ...(b.reason ? { reason: b.reason } : {}) });
        } else {
          if (u.status !== "disabled") throw new HttpError(409, "Not inactive");
          await enableMember(u._id);
          await audit(admin._id, "participant.enable", String(u._id), { bulk: true });
        }
        done++;
      } catch (e) {
        if (!(e instanceof HttpError)) throw e;
        skipped.push({ email: u.email, reason: e.message });
      }
    }
    return NextResponse.json({ ok: true, done, skipped });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: zodMessage(e) }, { status: 400 });
    return handleError(e);
  }
}
