import { z } from "zod";

/** Nama peserta disimpan terpisah (givenName + surname); `name` = "Given Surname" dipakai untuk tampilan, email, dan PDF. */
export function composeName(givenName: string, surname: string) {
  return `${givenName} ${surname}`.replace(/\s+/g, " ").trim();
}

/** Akun lama hanya punya `name`: pisahkan token terakhir sebagai surname (bisa diperbaiki pengguna di Profil). */
export function splitName(name?: string | null) {
  const t = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (t.length < 2) return { givenName: t[0] ?? "", surname: "" };
  return { givenName: t.slice(0, -1).join(" "), surname: t[t.length - 1] };
}

/** Nomor telepon: 9 sampai 15 angka; spasi, tanda hubung, dan + boleh ditulis (buku handoff Tabel 6.2). */
export const PHONE_RULE = "Phone number must be 9 to 15 digits, e.g. 0812 5550 1234";
export const validPhone = (s: string) => /^[0-9+\-\s]+$/.test(s) && /^\d{9,15}$/.test(s.replace(/\D/g, ""));
export const phoneSchema = z.string().trim().max(24).refine(validPhone, PHONE_RULE);
