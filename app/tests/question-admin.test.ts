import { describe, expect, it } from "vitest";
import { assertEditorMay } from "@/lib/question-admin";
import { testSchema } from "@/lib/admin-schemas";

describe("aturan penulis soal", () => {
  it("editor hanya draft dan review, juga saat memulihkan versi", () => {
    expect(() => assertEditorMay("content_editor", "draft", "review")).not.toThrow();
    expect(() => assertEditorMay("content_editor", "draft", "published")).toThrow();
    expect(() => assertEditorMay("content_editor", "published", "draft")).toThrow();
    expect(() => assertEditorMay("academic_admin", "published", "archived")).not.toThrow();
  });
});

describe("tes tanpa soal", () => {
  const t = { name: "Uji", kind: "practice", sections: [] };
  it("boleh sebagai draf, tidak boleh dibuka", () => {
    expect(testSchema.safeParse({ ...t, active: false }).success).toBe(true);
    expect(testSchema.safeParse({ ...t, active: true }).success).toBe(false);
  });
});
