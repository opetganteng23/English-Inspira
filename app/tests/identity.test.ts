import { describe, it, expect } from "vitest";
import { identityDone, bukaFoto } from "@/lib/identity";
import { encryptField } from "@/lib/crypto";
import { nilaiFoto } from "@/lib/mutu-foto";
import { PARAM_DEFAULTS, PARAM_SCHEMAS } from "@/lib/config";

const now = new Date("2026-12-29T03:00:00Z"), jam = (n: number) => new Date(+now - n * 3_600_000);
describe("cek identitas (L-13)", () => {
  it("selesai hanya bila kedua foto baru, atau petugas mengizinkan", () => {
    expect(identityDone(null, now)).toBe(false);
    expect(identityDone({ doneAt: undefined, waivedAt: undefined }, now)).toBe(false);
    expect(identityDone({ doneAt: jam(1), waivedAt: undefined }, now)).toBe(true);
    expect(identityDone({ doneAt: jam(25), waivedAt: undefined }, now)).toBe(false);
    expect(identityDone({ doneAt: undefined, waivedAt: jam(100) }, now)).toBe(true);
  });
  it("isi foto terenkripsi dan bisa dibuka lagi", () => {
    const enc = encryptField("QUJD");
    expect(enc).not.toContain("QUJD");
    expect(bukaFoto({ enc, mime: "image/jpeg" })).toBe("data:image/jpeg;base64,QUJD");
  });
  it("aturan yang tersimpan sebelum ada cek identitas tetap terbaca, dengan cek menyala dan masa simpan 30 hari", () => {
    const { identityCheck: _a, identityRetentionDays: _b, ...lama } = PARAM_DEFAULTS.program_rules; void _a; void _b;
    expect(PARAM_SCHEMAS.program_rules.parse({ ...lama, simMaxAttempts: 3 })).toMatchObject({ simMaxAttempts: 3, identityCheck: true, identityRetentionDays: 30 });
  });
  it("mutu foto: gelap, silau, buram, dan baik", () => {
    const buat = (f: (x: number, y: number) => number) => { const p = new Uint8ClampedArray(64 * 40 * 4); for (let y = 0; y < 40; y++) for (let x = 0; x < 64; x++) p.fill(f(x, y), (y * 64 + x) * 4, (y * 64 + x) * 4 + 4); return nilaiFoto(p, 64, 40, true); };
    expect(buat(() => 10)).toBe("gelap");
    expect(buat((x) => (x < 32 ? 255 : 120))).toBe("silau");
    expect(buat((x) => 100 + x)).toBe("buram");
    expect(buat((x, y) => ((x >> 1) + (y >> 1)) % 2 ? 60 : 200)).toBe("baik");
  });
});
