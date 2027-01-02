import { describe, expect, it } from "vitest";
import { passageToHtml, passageToText } from "@/lib/passage-text";

describe("teks bacaan", () => {
  it("baris kosong menjadi paragraf, tanda khusus aman, huruf tebal tetap", () => {
    expect(passageToHtml("Bees & <b>ants</b>.\nLine two.\n\n5 < 7")).toBe("<p>Bees &amp; <b>ants</b>.<br>Line two.</p>\n<p>5 &lt; 7</p>");
  });
  it("HTML dengan tag blok dipakai apa adanya", () => {
    const h = "<p>A</p><table><tr><td>1</td></tr></table>";
    expect(passageToHtml(h)).toBe(h);
    expect(passageToText(h)).toBe(h);
  });
  it("bolak-balik tanpa berubah", () => {
    for (const t of ["One.\n\nTwo <i>x</i>.", "A & B\nC", "He said \"hi\""]) expect(passageToText(passageToHtml(t))).toBe(t);
    const lt = passageToHtml("5 < 7");
    expect(passageToHtml(passageToText(lt))).toBe(lt);
  });
});
