import { connectDB } from "./db";
import { AnalyticsEvent } from "@/models/AnalyticsEvent";

// Sembilan event analitik (buku handoff Tabel 7.3). Jangan pernah mengirim nama, email, isi pencarian, jawaban soal, atau percakapan AI.
export const EVENTS = {
  onboarding_step_done: ["langkah", "dilewati"], prep_item_done: ["jenis"], test_started: ["jenis"], test_submitted: ["jenis", "jedaDetik"], practice_completed: ["topik", "benar", "total"],
  official_requested: ["ulang"], certificate_downloaded: [], certificate_shared: ["tujuan"], help_no_result: ["jumlahKata"],
} as const satisfies Record<string, readonly string[]>;
export type EventName = keyof typeof EVENTS;

/** Hanya properti yang terdaftar yang disimpan. Kegagalan mencatat tidak pernah mengganggu peserta. */
export async function logEvent(user: { role: string; institutionId?: unknown; qaTester?: boolean | null }, name: EventName, props: Record<string, unknown> = {}) {
  if (user.role !== "participant" || user.qaTester) return;
  try {
    await connectDB();
    const allow = EVENTS[name] as readonly string[];
    const clean = Object.fromEntries(Object.entries(props).filter(([k, v]) => allow.includes(k) && ["string", "number", "boolean"].includes(typeof v)).map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 60) : v]));
    await AnalyticsEvent.create({ name, props: clean, institutionId: user.institutionId });
  } catch (e) { console.error("[event]", (e as Error).message); }
}
