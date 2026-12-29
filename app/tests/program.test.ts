import { describe, it, expect } from "vitest";
import { deriveStatus, stageOf, gapTo, type Facts } from "@/lib/program-status";
import { ALLOWED, deriveOfficial, eligible } from "@/lib/official";
import { buildSessions, mergeSessions, doneCount } from "@/lib/practice";
import { onBreak } from "@/lib/attempts";
import { buatIcs } from "@/lib/kalender";

const f = (x: Partial<Facts> = {}): Facts => ({ pending: false, placed: false, inProgress: false, blocked: false, seat: "none", ...x });

describe("status program (Tabel 3.2)", () => {
  it("lima status diturunkan dari fakta", () => {
    expect(deriveStatus(f()).status).toBe("new");
    expect(deriveStatus(f({ seat: "upcoming" })).status).toBe("waiting");
    expect(deriveStatus(f({ seat: "open" })).status).toBe("ready");
    expect(deriveStatus(f({ pending: true })).status).toBe("review");
    expect(deriveStatus(f({ placed: true })).status).toBe("done");
  });
  it("jadwal terlewat kembali menunggu jadwal dengan tanda terlewat", () => expect(deriveStatus(f({ seat: "closed" }))).toMatchObject({ status: "new", missed: true }));
  it("tes yang sedang berjalan tetap bisa dilanjutkan walau periode ditutup", () => expect(deriveStatus(f({ inProgress: true, blocked: true }))).toMatchObject({ status: "ready", paused: true }));
  it("hasil yang belum diumumkan tidak pernah terbaca selesai", () => expect(deriveStatus(f({ pending: true, placed: true })).status).toBe("review"));
  it("empat tahap perjalanan", () => {
    expect(stageOf({ status: "review", simOpen: true, official: "ready" })).toBe(1);
    expect(stageOf({ status: "done", simOpen: false, official: "locked" })).toBe(2);
    expect(stageOf({ status: "done", simOpen: true, official: "locked" })).toBe(3);
    expect(stageOf({ status: "done", simOpen: true, official: "asked" })).toBe(4);
  });
  it("jarak ke target", () => { expect(gapTo(450, 500)).toBe(50); expect(gapTo(520, 500)).toBe(0); expect(gapTo(null, 500)).toBeNull(); expect(gapTo(450, null)).toBeNull(); });
});

describe("status tes resmi (Tabel 3.3)", () => {
  const now = new Date("2026-12-29T03:00:00Z"), jam = (n: number) => new Date(+now + n * 3_600_000);
  const x = { lastSim: 520, target: 500, needsTarget: true, simDone: true };
  type R = Parameters<typeof deriveOfficial>[0];
  const r = (o: object) => ({ status: "booked", ...o }) as R;
  it("syarat memakai skor simulasi terakhir terhadap target sekarang (A-16)", () => {
    expect(eligible(x)).toBe(true);
    expect(eligible({ ...x, lastSim: 499 })).toBe(false);
    expect(eligible({ ...x, simDone: false })).toBe(false);
    expect(eligible({ ...x, lastSim: 400, needsTarget: false })).toBe(true);
    expect(deriveOfficial(null, x, now)).toBe("ready");
    expect(deriveOfficial(null, { ...x, lastSim: 400 }, now)).toBe("locked");
  });
  it("jadwal: terjadwal, hari ini, terlewat", () => {
    expect(deriveOfficial(r({ opensAt: jam(72), closesAt: jam(75) }), x, now)).toBe("booked");
    expect(deriveOfficial(r({ opensAt: jam(-1), closesAt: jam(2) }), x, now)).toBe("day");
    expect(deriveOfficial(r({ opensAt: jam(-5), closesAt: jam(-2) }), x, now)).toBe("missed");
  });
  it("yang sudah mulai mengerjakan tidak menjadi terlewat", () => expect(deriveOfficial(r({ opensAt: jam(-5), closesAt: jam(-2), attemptId: "a" }), x, now)).toBe("day"));
  it("permintaan yang dibatalkan kembali ke syarat", () => expect(deriveOfficial(r({ status: "cancelled" }), x, now)).toBe("ready"));
  it("terkirim hanya bisa menjadi hasil", () => expect(ALLOWED.sent).toEqual(["result"]));
});

describe("rencana enam sesi", () => {
  const rows = [{ section: "structure" as const, topic: "tense" }, { section: "listening" as const, topic: "detail" }, { section: "reading" as const, topic: "inference" }];
  it("enam sesi: dua topik terlemah bergantian, lalu bacaan yang lebih panjang", () => {
    const s = buildSessions(rows, 15);
    expect(s.map((i) => i.topic)).toEqual(["tense", "detail", "tense", "detail", "tense", "inference"]);
    expect(s[5].minutes).toBeGreaterThan(s[0].minutes);
  });
  it("tanpa data topik tetap enam sesi", () => expect(buildSessions([], 30)).toHaveLength(6));
  it("sesi yang sudah selesai tidak berubah saat rencana diganti", () => {
    const cur = buildSessions(rows, 15); cur[0].doneAt = new Date();
    const m = mergeSessions(cur, buildSessions([rows[1], rows[0], rows[2]], 45));
    expect(m[0]).toBe(cur[0]); expect(m[1].topic).toBe("tense"); expect(m[1].minutes).toBe(15); expect(doneCount({ sessions: m })).toBe(1);
  });
});

it("jeda antarbagian: hanya selama tes berjalan dan waktu mulai masih di depan", () => {
  const depan = new Date(Date.now() + 60_000), lalu = new Date(Date.now() - 1000);
  expect(onBreak({ status: "in_progress", sectionStartedAt: depan })).toBe(true);
  expect(onBreak({ status: "in_progress", sectionStartedAt: lalu })).toBe(false);
  expect(onBreak({ status: "submitted", sectionStartedAt: depan })).toBe(false);
});

it("berkas kalender memakai UTC dan berakhir paling lambat saat jendela ditutup", () => {
  const t = buatIcs({ id: "a", title: "Tes awal, EPTA", opensAt: "2026-12-29T02:00:00Z", closesAt: "2026-12-29T03:00:00Z", minutes: 115 });
  expect(t).toContain("DTSTART:20261229T020000Z"); expect(t).toContain("DTEND:20261229T030000Z"); expect(t).toContain("SUMMARY:Tes awal\\, EPTA");
});

describe("keputusan OPET 30 Des 2026", () => {
  it("tes resmi terbuka setelah satu simulasi, tanpa harus mencapai target", async () => {
    const { PARAM_DEFAULTS } = await import("@/lib/config"), needsTarget = PARAM_DEFAULTS.program_rules.officialNeedsTarget;
    expect(eligible({ lastSim: 400, target: 550, needsTarget, simDone: true })).toBe(true);
    expect(eligible({ lastSim: null, target: 550, needsTarget, simDone: false })).toBe(false);
  });
  it("sertifikat berlaku 2 tahun dari tanggal tes, dihitung menurut WIB", async () => {
    const { berlakuSampai, kedaluwarsa } = await import("@/lib/certificates");
    const v = berlakuSampai(new Date("2026-12-29T18:00:00Z"), 2)!; // 30 Des 01.00 WIB
    expect(v.toISOString()).toBe("2028-12-30T16:59:59.000Z");
    expect(kedaluwarsa(v, new Date("2028-12-30T16:00:00Z"))).toBe(false);
    expect(kedaluwarsa(v, new Date("2028-12-30T17:00:00Z"))).toBe(true);
    expect(berlakuSampai(new Date("2028-02-29T03:00:00Z"), 2)!.toISOString()).toBe("2030-02-28T16:59:59.000Z");
    expect(berlakuSampai(new Date(), 0)).toBeUndefined();
    expect(kedaluwarsa(null)).toBe(false);
  });
});
