import { connectDB } from "@/lib/db";
import { releasedFilter } from "@/lib/attempt-release";
import { requireRole, handleError } from "@/lib/rbac";
import { decryptField } from "@/lib/crypto";
import { User } from "@/models/User";
import { Attempt } from "@/models/Test";
import { CounselorThread } from "@/models/Counselor";
import { ItpRegistration, Certificate } from "@/models/Itp";
import { MaterialProgress } from "@/models/Material";
import { PracticePlan, PracticeSession } from "@/models/Practice";
import { OfficialRequest } from "@/models/Official";
import { IdentityCheck } from "@/models/Identity";
import { bukaFoto } from "@/lib/identity";

export const dynamic = "force-dynamic";

/** Hak akses data (UU PDP): unduh semua data pribadi milik sendiri sebagai JSON. */
export async function GET() {
  try {
    const me = await requireRole(["participant", "coach", "inst_admin", "admin"], { allowEnded: true });
    await connectDB();
    const [user, attempts, threads, regs, certs, progress, plans, practice, official, identity] = await Promise.all([
      User.findById(me._id).lean(),
      Attempt.find({ userId: me._id, ...releasedFilter() }).select("-aiAnalysis.error").lean(),
      CounselorThread.find({ userId: me._id }).lean(),
      ItpRegistration.find({ userId: me._id }).lean(),
      Certificate.find({ userId: me._id }).lean(),
      MaterialProgress.find({ userId: me._id }).lean(),
      PracticePlan.find({ userId: me._id }).lean(), PracticeSession.find({ userId: me._id }).lean(), OfficialRequest.find({ userId: me._id }).lean(), IdentityCheck.find({ userId: me._id }).lean(),
    ]);
    const data = {
      exportedAt: new Date(), user,
      attempts, counselorThreads: threads, certificates: certs, materialProgress: progress, practicePlans: plans, practiceSessions: practice, officialRequests: official,
      identityChecks: identity.map(({ doc, face, ...r }) => ({ ...r, doc: doc?.enc ? { at: doc.at, image: bukaFoto(doc) } : null, face: face?.enc ? { at: face.at, image: bukaFoto(face) } : null })),
      itpRegistrations: regs.map(({ nikEnc, ...r }) => ({ ...r, nik: decryptField(nikEnc) })), // NIK milik sendiri didekripsi
    };
    return new Response(JSON.stringify(data, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": 'attachment; filename="my-data.json"', "Cache-Control": "private, no-store" } });
  } catch (e) {
    return handleError(e);
  }
}
