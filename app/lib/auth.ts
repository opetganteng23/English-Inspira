import { SignJWT, jwtVerify } from "jose";
import { isCentralStaff } from "@/lib/role-home";
import { cookies } from "next/headers";
import { connectDB } from "./db";
import { hasActiveEnrollment, maySignIn } from "./access";
import { User, type Role } from "@/models/User";

export const SESSION_COOKIE = "epta_session";
const MAX_AGE = 60 * 60 * 24 * 7;

const secret = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET is required (min 32 characters)");
  return new TextEncoder().encode(s);
};

export type Session = { uid: string; role: Role };

export async function createSession(uid: string, role: Role) {
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(uid)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function destroySession() {
  cookies().set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function verifyToken(token?: string): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return { uid: payload.sub as string, role: payload.role as Role };
  } catch {
    return null;
  }
}

/**
 * User terkini dari DB. Peran/status dicek ulang (bisa berubah setelah token terbit):
 * akun disabled ditolak, dan semua peran selain admin wajib punya enrollment aktif.
 * Status "invited" lolos di sini agar bisa menyelesaikan persetujuan data; handler lain menolaknya lewat requireRole.
 */
export async function getCurrentUser() {
  const user = await getSignedInUser();
  return user && !user.accessEnded ? user : null;
}

/**
 * Seperti getCurrentUser, tetapi peserta yang masa aksesnya berakhir tetap dikenali (`accessEnded: true`).
 * Pakai hanya untuk halaman dan API yang tetap terbuka menurut A-21: hasil, sertifikat, profil, dan bantuan.
 */
export async function getSignedInUser() {
  const sess = await verifyToken(cookies().get(SESSION_COOKIE)?.value);
  if (!sess) return null;
  await connectDB();
  const user = await User.findById(sess.uid).lean();
  if (!user || user.status === "disabled") return null;
  if (isCentralStaff(user.role) || (await hasActiveEnrollment(user._id))) return { ...user, accessEnded: false };
  return (await maySignIn(user)) ? { ...user, accessEnded: true } : null;
}
