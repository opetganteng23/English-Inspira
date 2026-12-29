import { NextResponse } from "next/server";
import { zodMessage } from "@/lib/zod-message";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { limit, clientIp, clearLimit } from "@/lib/ratelimit";
import { handleError, HttpError } from "@/lib/rbac";
import { sha256 } from "@/lib/participants";
import { hashPassword, passwordSchema } from "@/lib/password";
import { audit } from "@/lib/audit";

const schema = z.object({ token: z.string().regex(/^[0-9a-f]{64}$/, "This reset link is invalid"), password: passwordSchema });

/** Periksa tautan saat dibuka, supaya tautan kedaluwarsa langsung menawarkan yang baru (L-03). */
export async function GET(req: Request) {
  try {
    await limit("verifyIp", clientIp(req));
    const t = new URL(req.url).searchParams.get("token") ?? "";
    if (!/^[0-9a-f]{64}$/.test(t)) return NextResponse.json({ valid: false });
    await connectDB();
    return NextResponse.json({ valid: !!(await User.exists({ resetTokenHash: sha256(t), resetExpiresAt: { $gt: new Date() } })) });
  } catch (e) { return handleError(e); }
}

/** Set password baru dari tautan reset. Tautan membuktikan kepemilikan email. */
export async function POST(req: Request) {
  try {
    const b = schema.parse(await req.json());
    await limit("verifyIp", clientIp(req));
    await connectDB();
    const user = await User.findOneAndUpdate(
      { resetTokenHash: sha256(b.token), resetExpiresAt: { $gt: new Date() } },
      { $set: { passwordHash: await hashPassword(b.password), loginFails: 0 }, $unset: { resetTokenHash: 1, resetExpiresAt: 1, pendingPasswordHash: 1, lockedAt: 1 } },
      { returnDocument: "after" }
    );
    if (!user) throw new HttpError(400, "This reset link is invalid or has expired. Request a new one.");
    if (!user.emailVerifiedAt) await User.updateOne({ _id: user._id }, { emailVerifiedAt: new Date() });
    await clearLimit("loginEmail", user.email.toLowerCase().trim()); // password baru: kunci akibat salah password dibuka
    await audit(user._id, "auth.password_reset", String(user._id));
    return NextResponse.json({ ok: true, name: user.givenName || user.name?.split(" ")[0] || null });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: zodMessage(e) }, { status: 400 });
    return handleError(e);
  }
}
