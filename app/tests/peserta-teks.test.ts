import { describe, it, expect } from "vitest";
import { pesan, halamanPeserta, PESAN } from "@/lib/pesan";
import { cariBantuan, BANTUAN } from "@/lib/bantuan";
import { validPhone, composeName } from "@/lib/person-name";
import { render, type TemplateName } from "@/lib/mail-templates";
import { CERT_NUMBER } from "@/lib/certificates";
import { questionSchema } from "@/lib/admin-schemas";
import { snapshotOf } from "@/lib/question-versions";

describe("pesan untuk peserta", () => {
  it("gangguan jaringan dan batas percobaan", () => {
    expect(pesan(new TypeError("Failed to fetch"))).toBe(PESAN.jaringan);
    expect(pesan("Too many attempts. Please try again in 12 minutes.")).toBe("Terlalu banyak percobaan. Coba lagi dalam 12 menit.");
  });
  it("pesan Indonesia dibiarkan, pesan Inggris yang tak dikenal tidak bocor", () => {
    expect(pesan("Belum ada soal untuk diulang.")).toBe("Belum ada soal untuk diulang.");
    expect(pesan("E11000 duplicate key error collection")).toBe(PESAN.umum);
    expect(pesan(undefined)).toBe(PESAN.umum);
  });
  it("halaman staf bukan halaman peserta", () => { expect(halamanPeserta("/latihan/1")).toBe(true); expect(halamanPeserta("/admin")).toBe(false); expect(halamanPeserta("/homes")).toBe(false); });
});

describe("Bantuan", () => {
  it.each(["wifi putus", "suara", "lupa sandi", "linkedin"])("pencarian '%s' menemukan jawaban", (q) => expect(cariBantuan(q).length).toBeGreaterThan(0));
  it("tanpa kata atau tanpa kecocokan: kosong", () => { expect(cariBantuan("  ")).toEqual([]); expect(cariBantuan("zzqxy")).toEqual([]); });
  it("id unik", () => expect(new Set(BANTUAN.map((b) => b.id)).size).toBe(BANTUAN.length));
});

describe("nama dan nomor telepon", () => {
  it("nama belakang opsional", () => expect(composeName("Sari", "")).toBe("Sari"));
  it("9 sampai 15 angka", () => { expect(validPhone("0812 5550 1234")).toBe(true); expect(validPhone("+62 812-5550-1234")).toBe(true); expect(validPhone("0812")).toBe(false); expect(validPhone("0812abc5550")).toBe(false); });
});

it("email hasil tidak pernah memuat skor (6.4)", () => {
  for (const t of ["placement_result", "official_result", "level_up", "analysis_ready"] as TemplateName[]) {
    const m = render(t, { name: "Sari", link: "https://contoh.test/results", title: "Tes awal", score: 487, scoreEst: 487, total: 487, level: "Level 487" });
    expect(m.subject + m.html, t).not.toContain("487");
  }
});

it("nomor sertifikat resmi acak, nomor lama tetap dikenali", () => {
  expect(CERT_NUMBER.test("EPTA-OFC-2026-7KQ2M-X9RTD")).toBe(true);
  expect(CERT_NUMBER.test("EPTA-ITP-2026-0012")).toBe(true);
  expect(CERT_NUMBER.test("EPTA-OFC-2026-7KQ2M")).toBe(false);
  expect(CERT_NUMBER.test("EPTA-OFC-2026-OIL01-X9RTD")).toBe(false);
});

it("petunjuk latihan pada soal: opsional, maksimal 300 huruf, masuk riwayat versi", () => {
  const q = { section: "structure", type: "t", stem: "s", options: ["a", "b"], answerKey: 0 };
  expect(questionSchema.safeParse(q).success).toBe(true);
  expect(questionSchema.safeParse({ ...q, hint: "x".repeat(301) }).success).toBe(false);
  expect(snapshotOf({ ...q, hint: "Cari subjeknya." }).hint).toBe("Cari subjeknya.");
});
