"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";
import { Modal } from "@/components/Modal";
import { ErrorNote, Loading } from "@/components/Charts";

type C = { id: string; userId: string; name: string; email: string; test: string; docType: "ktp" | "passport" | null; doc: string | null; face: string | null; doneAt: string | null; helpAt: string | null; waivedAt: string | null; note: string | null; purgedAt: string | null; started: boolean };
const wib = (d: string) => `${new Date(d).toLocaleString("en-GB", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} WIB`;

/** Cek identitas sebelum tes resmi: lihat foto, dan izinkan peserta yang tidak bisa memotret. */
export function IdentityChecks() {
  const { data, error, loading, reload } = useApi<{ days: number; required: boolean; checks: C[] }>("/api/admin/identity");
  const [view, setView] = useState<C | null>(null), [waive, setWaive] = useState<C | null>(null);
  const need = (c: C) => !!c.helpAt && !c.waivedAt && !c.doneAt && !c.started;
  const rows = [...(data?.checks ?? [])].sort((a, b) => Number(need(b)) - Number(need(a)));
  const status = (c: C): [string, string] => (need(c) ? ["Needs help", "badge-warn"] : c.waivedAt ? ["Allowed without photos", "badge-ok"] : c.doneAt ? ["Photos taken", "badge-ok"] : ["Not finished", "badge-muted"]);
  return (
    <section id="identity" className="flex scroll-mt-6 flex-col gap-3">
      <div><h2 className="font-display text-lg font-extrabold text-navy">Identity checks</h2><p className="text-sm text-ink-soft">{data && !data.required ? "The identity check is switched off in the program rules. " : ""}Participants take a photo of their ID and their face before an official test in the app. Photos are encrypted, every view is recorded, and they are deleted {data?.days ?? 30} days after they are taken. Compare them with the participant’s name before you publish a score.</p></div>
      <ErrorNote text={error} />
      {loading && !data ? <Loading /> : (
        <div className="table-wrap"><table>
          <thead><tr><th>Participant</th><th>Test</th><th>Status</th><th /></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td><span className="font-semibold">{c.name}</span><br /><span className="text-xs text-ink-soft">{c.email}</span></td>
                <td className="text-sm">{c.test}{c.started && <span className="block text-xs text-ink-soft">Test started</span>}</td>
                <td><span className={status(c)[1]}>{status(c)[0]}</span><span className="block text-xs text-ink-soft">{c.waivedAt ? `${wib(c.waivedAt)}${c.note ? ` · ${c.note}` : ""}` : c.doneAt ? wib(c.doneAt) : c.helpAt ? `Asked ${wib(c.helpAt)}` : ""}{c.purgedAt ? " · photos deleted" : ""}</span></td>
                <td className="whitespace-nowrap text-right">{(c.doc || c.face) && <button className="font-semibold text-brand" onClick={() => setView(c)}>View photos</button>}{!c.started && !c.waivedAt && !c.doneAt && <button className="ml-3 font-semibold text-brand" onClick={() => setWaive(c)}>Allow without photos</button>}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={4} className="p-6 text-center text-ink-soft">No identity checks yet.</td></tr>}
          </tbody>
        </table></div>
      )}
      {view && <Photos c={view} onClose={() => setView(null)} />}
      {waive && <Waive c={waive} onClose={() => setWaive(null)} onSaved={() => { setWaive(null); reload(); }} />}
    </section>
  );
}

function Photos({ c, onClose }: { c: C; onClose: () => void }) {
  const { data, error } = useApi<{ doc: string | null; face: string | null }>(`/api/admin/identity/${c.id}`);
  const one = (l: string, s: string | null) => <figure className="flex flex-col gap-2"><figcaption className="text-sm font-semibold text-navy">{l}</figcaption>{s ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={s} alt={`${l} of ${c.name}`} className="w-full rounded-xl border border-line" /> : <p className="text-sm text-ink-soft">Not available.</p>}</figure>;
  return <Modal title={`Identity check: ${c.name}`} onClose={onClose} wide><ErrorNote text={error} />{!data ? !error && <Loading /> : <div className="grid gap-4 sm:grid-cols-2">{one(c.docType === "passport" ? "Passport" : "ID card (KTP)", data.doc)}{one("Face", data.face)}</div>}</Modal>;
}

function Waive({ c, onClose, onSaved }: { c: C; onClose: () => void; onSaved: () => void }) {
  const [note, setNote] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) { e.preventDefault(); setBusy(true); setErr(""); try { await api(`/api/admin/identity/${c.id}`, { json: { note } }); onSaved(); } catch (x) { setErr((x as Error).message); setBusy(false); } }
  return (
    <Modal title={`Allow ${c.name} without photos?`} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-4">
        <p className="text-sm text-ink-soft">Confirm the participant’s identity another way first, for example in a video call. They can then start this test without the two photos.</p>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-navy">How did you confirm it?<input required minLength={3} maxLength={300} className="field font-normal" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Video call, ID card shown" /></label>
        <ErrorNote text={err} />
        <button className="btn-solid self-start" disabled={busy}>{busy ? "Saving…" : "Allow this test"}</button>
      </form>
    </Modal>
  );
}
