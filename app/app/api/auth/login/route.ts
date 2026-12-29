import { NextResponse } from "next/server";
import { isCentralStaff } from "@/lib/role-home";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { createSession } from "@/lib/auth";
import { maySignIn, accessDeniedMessage } from "@/lib/access";
import { limit, clientIp, ghostFail } from "@/lib/ratelimit";
import { handleError, HttpError } from "@/lib/rbac";
import { checkPassword } from "@/lib/password";
import { verifyCaptcha } from "@/lib/captcha";
import { programRules } from "@/lib/config";
import { audit } from "@/lib/audit";

const schema = z.object({ email: z.email().max(200), password: z.string().min(1).max(128), adminOnly: z.boolean().optional(), captcha: z.unknown().optional() });
const WRONG = "Wrong email or password. Invited but never set a password? Open the link in your invitation email, or use Forgot password.";

const LOCKED = "Account locked after too many wrong passwords. Reset your password to unlock it.";

/**
 * Login email + password. Akun peserta, coach, dan institusi dikunci setelah lima kali salah berturut-turut (A-02) sampai kata sandinya diatur ulang.
 * Email yang tidak terdaftar "terkunci" dengan cara yang sama, supaya penguncian tidak membocorkan email mana yang punya akun.
 * Pesan salah selalu sama agar keberadaan akun tidak bisa ditebak. */
export async function POST(req: Request) {
  try {
    const body = schema.parse(await req.json());
    const email = body.email.toLowerCase().trim();
    const ip = clientIp(req);
    await limit("loginIp", ip);
    await verifyCaptcha(body.captcha, ip);
    await limit("loginEmail", email);
    await connectDB();
    const user = await User.findOne({ email }).select("+passwordHash +loginFails +lockedAt");
    const max = (await programRules()).loginMaxFails;
    const lockable = !user || !isCentralStaff(user.role);
    if (lockable && user?.lockedAt) throw new HttpError(423, LOCKED, "locked");
    if (!(await checkPassword(body.password, user?.passwordHash)) || !user) {
      if (lockable) {
        const n = user ? (await User.findOneAndUpdate({ _id: user._id }, { $inc: { loginFails: 1 } }, { returnDocument: "after" }).select("+loginFails").lean())?.loginFails ?? 0 : await ghostFail(email);
        if (n >= max) {
          if (user) { await User.updateOne({ _id: user._id, lockedAt: null }, { $set: { lockedAt: new Date() } }); await audit(user._id, "auth.locked", String(user._id)); }
          throw new HttpError(423, LOCKED, "locked");
        }
      }
      throw new HttpError(400, WRONG);
    }
    if (body.adminOnly && !isCentralStaff(user.role)) throw new HttpError(403, "This sign-in page is for admins only. Use the regular sign-in page.");
    if (user.status === "disabled") throw new HttpError(403, "Account deactivated");
    if (!isCentralStaff(user.role) && !(await maySignIn(user))) throw new HttpError(403, await accessDeniedMessage(user._id));
    user.loginFails = 0;
    user.lastLoginAt = new Date();
    await user.save();
    await createSession(String(user._id), user.role);
    return NextResponse.json({ ok: true, role: user.role, needsConsent: user.status === "invited" });
  } catch (e) {
    if (e instanceof z.ZodError) return NextResponse.json({ error: "Enter your email and password" }, { status: 400 });
    return handleError(e);
  }
}
