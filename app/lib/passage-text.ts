// Bacaan ditulis sebagai teks biasa: baris kosong memisahkan paragraf, <b>/<i>/<u> boleh dipakai. Bila penulis menempelkan HTML
// dengan tag blok (p, ul, table, ...), isinya dipakai apa adanya. Server tetap menyaring hasil akhirnya (sanitizePassage).
const BLOCK = /<\/?(p|ul|ol|li|table|thead|tbody|tr|th|td|h3|h4|blockquote|br|img)\b[^>]*>/i;
const INLINE = /&lt;(\/?(?:b|strong|i|em|u|sub|sup))&gt;/gi;
const decode = (x: string) => x.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

export function passageToHtml(text: string) {
  const t = text.replace(/\r\n?/g, "\n").trim();
  if (!t || BLOCK.test(t)) return t;
  return t
    .split(/\n\s*\n+/)
    .map((p) => `<p>${p.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(INLINE, "<$1>").replace(/\n/g, "<br>")}</p>`)
    .join("\n");
}

/** Kebalikannya, untuk mengubah bacaan tersimpan. Bacaan dengan tabel, daftar, atau gambar tetap tampil sebagai HTML. */
export function passageToText(html: string) {
  const inner = html.trim();
  if (!/^(\s*<p>[\s\S]*?<\/p>\s*)+$/i.test(inner)) return inner;
  const text = inner.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>\s*<p>/gi, "\n\n").replace(/^<p>|<\/p>$/gi, "");
  return BLOCK.test(text) || /<(?!\/?(?:b|strong|i|em|u|sub|sup)>)/i.test(text) || /&lt;/.test(text) ? inner : decode(text);
}
