import { NextResponse } from "next/server";
import type { QueryFilter } from "mongoose";
import { getSignedInUser } from "./auth";
import type { Role, UserDoc } from "@/models/User";

/** Peran staf pusat. admin: semua; academic_admin: konten dan tes (tanpa pengguna, parameter, pengaturan, audit); content_editor: hanya menulis soal dan audio sampai status review. */
export const CONTENT_ROLES: Role[] = ["admin", "academic_admin", "content_editor"];
/** Siapa yang boleh membuat dan mengubah grup audio/bacaan. */
export const GROUP_ROLES: Role[] = ["admin", "academic_admin", "content_editor"]; // keputusan pemilik 2 Jan 2027
export const ACADEMIC_ROLES: Role[] = ["admin", "academic_admin"];
export const STAFF_ROLES: Role[] = ["admin", "academic_admin", "content_editor"];

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

/**
 * Panggil di awal setiap handler terproteksi.
 * Akun berstatus "invited" (belum menyetujui penggunaan data) ditolak kecuali allowInvited.
 */
export async function requireRole(roles: Role[], opts: { allowInvited?: boolean; allowEnded?: boolean } = {}) {
  const user = await getSignedInUser();
  if (!user) throw new HttpError(401, "Not signed in");
  // Masa akses berakhir (A-21): hanya API yang menyatakan allowEnded yang tetap melayani.
  if (user.accessEnded && !opts.allowEnded) throw new HttpError(403, "Your access has ended. Contact your institution.", "access_ended");
  if (!roles.includes(user.role)) throw new HttpError(403, "No access");
  if (user.status === "invited" && !opts.allowInvited) throw new HttpError(403, "Complete the data consent first", "consent_required");
  return user;
}

/** Peran yang datanya dibatasi pada satu institusi. Filter ini wajib di level query, bukan hanya di UI. */
export const INSTITUTION_SCOPED: Role[] = ["inst_admin", "coach"];

export function scopeByInstitution<T = UserDoc>(
  user: Pick<UserDoc, "role" | "institutionId">,
  filter: QueryFilter<T> = {}
): QueryFilter<T> {
  if (INSTITUTION_SCOPED.includes(user.role)) {
    if (!user.institutionId) throw new HttpError(403, "The account is not linked to an institution yet");
    return { ...filter, institutionId: user.institutionId } as QueryFilter<T>;
  }
  return filter;
}

export function handleError(e: unknown) {
  if (e instanceof HttpError) return NextResponse.json({ error: e.message, ...(e.code ? { code: e.code } : {}) }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Server error" }, { status: 500 });
}
