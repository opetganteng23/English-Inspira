"use client";

import Link from "next/link";
import { useState } from "react";
import { useApi } from "@/lib/useApi";
import { api, tgl } from "@/lib/client";
import { askConfirm } from "@/components/Feedback";
import { Modal } from "@/components/Modal";
import { ErrorNote, Loading } from "@/components/Charts";
import { IdentityChecks } from "@/components/IdentityChecks";

type Sc = { listening?: number; structure?: number; reading?: number; total?: number };
type R = { id: string; userId: string; name: string; email: string; institution: string | null; status: "asked" | "booked" | "sent" | "result"; retake: boolean; when: string | null; reason: string | null; simScore: number | null; target: number | null; askedAt: string | null; opensAt: string | null; closesAt: string | null; place: string | null; testId: string | null; testName: string | null; change: { when?: string; reason?: string } | null; started: boolean; score: Sc | null; certificate: string | null; computed: Sc | null };
type D = { tests: { id: string; name: string }[]; counts: Record<string, number>; requests: R[] };
const TABS: [string, string][] = [["asked", "To schedule"], ["booked", "Scheduled"], ["sent", "Awaiting score"], ["result", "Published"], ["", "All"]];
const ST: Record<R["status"], [string, string]> = { asked: ["To schedule", "badge-warn"], booked: ["Scheduled", "badge-ok"], sent: ["Awaiting score", "badge-warn"], result: ["Published", "badge-muted"] };
const WHEN: Record<string, string> = { weekday: "Weekdays", weekend: "Weekends", any: "Any time" };
const label = "flex flex-col gap-1.5 text-sm font-semibold text-navy";
// Isian tanggal selalu dibaca sebagai WIB, tidak bergantung zona perangkat admin.
const toWib = (iso: string | null) => (iso ? new Date(+new Date(iso) + 7 * 3_600_000).toISOString().slice(0, 16) : "");
const fromWib = (v: string) => new Date(`${v}:00+07:00`).toISOString();
const wib = (d: string) => `${new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })} WIB`;

/** Permintaan tes resmi dari peserta: jadwalkan, tandai sudah dikerjakan, lalu terbitkan skor dan sertifikatnya. */
export default function OfficialRequests() {
  const [tab, setTab] = useState("asked");
  const { data, error, loading, reload } = useApi<D>(`/api/admin/official?status=${tab}`);
  const [book, setBook] = useState<R | null>(null), [pub, setPub] = useState<R | null>(null), [err, setErr] = useState("");
  async function taken(r: R) {
    if (!(await askConfirm(`${r.name} will move to “Awaiting score”. Use this only for tests taken at a venue; tests in the app move automatically.`, { title: "Mark as taken?", confirmLabel: "Mark as taken", danger: false }))) return;
    setErr(""); try { await api(`/api/admin/official/${r.id}`, { json: { action: "taken" } }); reload(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="flex flex-col gap-5">
      <div><h1 className="page-title">Official test requests</h1><p className="text-sm text-ink-soft">Participants ask for a schedule after reaching their target in a simulation. You set the schedule and publish the official score; the certificate is issued with it.</p></div>
      <div role="group" aria-label="Status" className="flex flex-wrap gap-2">{TABS.map(([k, l]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={tab === k ? "btn-solid !min-h-[40px]" : "btn-outline !min-h-[40px]"}>{l}{k && data?.counts[k] ? ` (${data.counts[k]})` : ""}</button>)}</div>
      <ErrorNote text={error || err} />
      {loading && !data ? <Loading /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Participant</th><th>Simulation / target</th><th>Preferred time</th><th>Schedule</th><th>Status</th><th /></tr></thead>
          <tbody>
            {data?.requests.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/admin/participants/${r.userId}`} className="font-semibold text-brand">{r.name}</Link><br /><span className="text-xs text-ink-soft">{r.email}{r.institution ? ` · ${r.institution}` : ""}{r.retake ? " · retake" : ""}</span></td>
                <td>{r.simScore ?? "-"} / {r.target ?? "-"}</td>
                <td className="text-sm">{WHEN[r.when ?? ""] ?? "-"}{r.reason && <span className="block text-xs text-ink-soft">{r.reason}</span>}{r.askedAt && <span className="block text-xs text-ink-soft">Asked {tgl(r.askedAt)}</span>}</td>
                <td className="text-sm">{r.opensAt ? <>{wib(r.opensAt)}<span className="block text-xs text-ink-soft">{[r.testId ? `In the app: ${r.testName ?? "test removed"}` : "", r.place].filter(Boolean).join(" · ")}</span></> : "-"}{r.change && <span className="mt-1 block rounded-lg bg-accent-tint p-2 text-xs text-navy"><b>Asks to change:</b> {WHEN[r.change.when ?? ""] ?? "Any time"}{r.change.reason ? `, ${r.change.reason}` : ""}</span>}</td>
                <td><span className={ST[r.status][1]}>{ST[r.status][0]}</span>{r.started && r.status === "booked" && <span className="block text-xs text-ink-soft">In progress</span>}{r.score && <span className="block text-xs text-ink-soft">Score {r.score.total}{r.certificate ? ` · ${r.certificate}` : ""}</span>}</td>
                <td className="whitespace-nowrap text-right">
                  {(r.status === "asked" || (r.status === "booked" && !r.started)) && <button className="font-semibold text-brand" onClick={() => setBook(r)}>{r.status === "asked" ? "Set schedule" : "Change schedule"}</button>}
                  {r.status === "booked" && !r.testId && <button className="ml-3 font-semibold text-brand" onClick={() => taken(r)}>Mark as taken</button>}
                  {(r.status === "sent" || r.status === "result") && <button className="font-semibold text-brand" onClick={() => setPub(r)}>{r.status === "sent" ? "Publish score" : "Correct score"}</button>}
                </td>
              </tr>
            ))}
            {data?.requests.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-ink-soft">Nothing here.</td></tr>}
          </tbody>
        </table></div>
      )}
      <IdentityChecks />
      {book && data && <Schedule r={book} tests={data.tests} onClose={() => setBook(null)} onSaved={() => { setBook(null); reload(); }} />}
      {pub && <Publish r={pub} onClose={() => setPub(null)} onSaved={() => { setPub(null); reload(); }} />}
    </div>
  );
}

function Schedule({ r, tests, onClose, onSaved }: { r: R; tests: D["tests"]; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ opensAt: toWib(r.opensAt), closesAt: toWib(r.closesAt), testId: r.testId ?? "", place: r.place ?? "" });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try { await api(`/api/admin/official/${r.id}`, { json: { action: "book", opensAt: fromWib(v.opensAt), closesAt: fromWib(v.closesAt), testId: v.testId || null, place: v.place.trim() || undefined } }); onSaved(); } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title={`Schedule for ${r.name}`} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <p className="text-sm text-ink-soft">Preferred: {WHEN[r.when ?? ""] ?? "any time"}. The participant gets an email and a notification.</p>
        <div className="grid gap-4 sm:grid-cols-2"><label className={label}>Opens (WIB)<input required type="datetime-local" className="field font-normal" value={v.opensAt} onChange={(e) => setV({ ...v, opensAt: e.target.value })} /></label><label className={label}>Latest start (WIB)<input required type="datetime-local" className="field font-normal" value={v.closesAt} onChange={(e) => setV({ ...v, closesAt: e.target.value })} /></label></div>
        <label className={label}>Test in the app<select className="field font-normal" value={v.testId} onChange={(e) => setV({ ...v, testId: e.target.value })}><option value="">Not in the app (taken at a venue)</option>{tests.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>{!tests.length && <span className="text-xs font-normal text-ink-soft">There is no active test of kind Final yet. Create one in Tests to hold the official test in the app.</span>}</label>
        <label className={label}>Venue {v.testId ? "(optional)" : ""}<input required={!v.testId} className="field font-normal" value={v.place} maxLength={200} onChange={(e) => setV({ ...v, place: e.target.value })} /></label>
        <ErrorNote text={err} />
        <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-solid" disabled={busy}>{busy ? "Saving…" : "Save and notify"}</button></div>
      </form>
    </Modal>
  );
}

function Publish({ r, onClose, onSaved }: { r: R; onClose: () => void; onSaved: () => void }) {
  const init = r.score ?? r.computed ?? {};
  const [v, setV] = useState({ listening: String(init.listening ?? ""), structure: String(init.structure ?? ""), reading: String(init.reading ?? "") });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const n = [v.listening, v.structure, v.reading].map(Number), ok = n.every((x) => Number.isInteger(x) && x >= 31 && x <= 68), total = ok ? Math.min(677, Math.max(310, Math.round((n.reduce((a, b) => a + b, 0) / 3) * 10))) : null;
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!ok) return setErr("Section scores must be whole numbers from 31 to 68");
    if (!(await askConfirm(`${r.name} gets an official score of ${total}. ${r.status === "sent" ? "The certificate is issued and an email is sent." : "The certificate keeps its number and shows the new score."}`, { title: r.status === "sent" ? "Publish this score?" : "Correct this score?", confirmLabel: r.status === "sent" ? "Publish" : "Correct", danger: false }))) return;
    setBusy(true); setErr("");
    try { await api(`/api/admin/official/${r.id}`, { json: { action: "publish", listening: n[0], structure: n[1], reading: n[2] } }); onSaved(); } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title={`Official score for ${r.name}`} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        {r.computed && <p className="rounded-lg bg-canvas p-3 text-sm">The app calculated Listening {r.computed.listening ?? "-"}, Structure {r.computed.structure ?? "-"}, Reading {r.computed.reading ?? "-"}. Check it before you publish.</p>}
        <div className="grid gap-4 sm:grid-cols-3">{(["listening", "structure", "reading"] as const).map((k) => <label key={k} className={`${label} capitalize`}>{k}<input required type="number" min={31} max={68} className="field font-normal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>)}</div>
        <p className="text-sm">Total score: <b className="text-navy">{total ?? "-"}</b></p>
        <ErrorNote text={err} />
        <div className="flex justify-end gap-2"><button type="button" className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-solid" disabled={busy}>{busy ? "Saving…" : r.status === "sent" ? "Publish score" : "Correct score"}</button></div>
      </form>
    </Modal>
  );
}
