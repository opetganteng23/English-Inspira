/** Berkas ICS untuk jadwal tes. Waktu ditulis dalam UTC, jadi tampil benar di WIB, WITA, maupun WIT. */
export function buatIcs(x: { id: string; title: string; opensAt: string | Date; closesAt?: string | Date | null; minutes?: number; note?: string; url?: string }) {
  const f = (d: string | Date) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const esc = (t: string) => t.replace(/\\/g, "\\\\").replace(/[,;]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
  const end = x.minutes ? new Date(Math.min(+new Date(x.opensAt) + x.minutes * 60_000, x.closesAt ? +new Date(x.closesAt) : Infinity)) : x.closesAt ?? new Date(+new Date(x.opensAt) + 3_600_000);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//English Inspira AI//ID", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${x.id}@english-inspira`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(x.opensAt)}`, `DTEND:${f(end)}`,
    `SUMMARY:${esc(x.title)}`, ...(x.note ? [`DESCRIPTION:${esc(x.note)}`] : []), ...(x.url ? [`URL:${x.url}`] : []), "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", `DESCRIPTION:${esc(x.title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
export function unduhIcs(x: Parameters<typeof buatIcs>[0]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([buatIcs(x)], { type: "text/calendar;charset=utf-8" }));
  a.download = "jadwal-tes.ics"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
