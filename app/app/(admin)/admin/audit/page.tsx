"use client";

import { Fragment, useState } from "react";
import { useApi } from "@/lib/useApi";
import { tgl } from "@/lib/client";
import { Loading, ErrorNote } from "@/components/Charts";

type Item = { id: string; at: string; action: string; target: string; targetName: string | null; actor: { name: string; email: string; role: string } | null; meta: unknown };

/** Kata kunci aksi menjadi kalimat yang mudah dibaca. */
const LABEL: Record<string, string> = {
  "question.create": "Created a question", "question.update": "Edited a question", "question.delete": "Deleted a question", "question.duplicate": "Duplicated a question", "question.restore": "Restored a question version",
  "user.create": "Added an account", "user.update": "Updated an account", "user.update_identity": "Changed name, email, or phone", "user.reset_link": "Sent a password reset link", "user.temp_password": "Issued a temporary password", "user.delete": "Deleted an account",
  "user.role_change": "Changed a role or institution", "user.email_change": "Changed their own email",
  "participant.activate": "Activated a participant", "participant.enable": "Reactivated a participant", "participant.disable": "Deactivated a participant", "participant.note": "Added a note", "participant.qa_on": "Gave QA tester access", "participant.qa_off": "Removed QA tester access", "participant.release_results": "Released a held result", "participant.dashboard_view": "Opened a participant dashboard", "participant.report_view": "Opened a participant report", "participant.activity_view": "Opened a test activity log", "participants.import": "Imported or invited participants",
  "enrollment.extend": "Extended access", "placement.retake_allowed": "Allowed a placement retake", "attempt.void": "Voided an attempt", "attempt.restore": "Restored an attempt", "attempt.terminate": "Ended a running test",
  "institution.create": "Added an institution", "institution.update": "Updated an institution", "institution.delete": "Deleted an institution", "institution.personnel_import": "Imported HR data",
  "auth.locked": "Account locked (wrong passwords)", "auth.password_change": "Changed their own password", "auth.password_reset": "Reset their password by email", "auth.invite_accepted": "Accepted an invitation", "auth.register": "Registered", "consent.accept": "Accepted the data consent",
  "data.erase": "Erased a participant's personal data", "settings.update": "Changed settings", "participant.view": "Opened a participant", "invitation.resend": "Resent an invitation",
  "question_type.create": "Added a question type", "question_type.update": "Edited a question type", "question_type.delete": "Deleted a question type",
};
const human = (a: string) => LABEL[a] ?? a.replace(/[._]/g, " ");

export default function AuditLog() {
  const [f, setF] = useState({ q: "", group: "", actor: "", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const qs = new URLSearchParams({ page: String(page), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) }).toString();
  const { data, loading, error } = useApi<{ items: Item[]; total: number; pages: number; groups: string[] }>(`/api/admin/audit?${qs}`);
  const set = (k: keyof typeof f, v: string) => { setPage(1); setF({ ...f, [k]: v }); };
  const csvHref = `/api/admin/audit?format=csv&${new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][])}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Audit Log</h1><p className="text-sm text-ink-soft">A record of who changed what and when: answer keys, content, accounts, settings, and access to personal data. {data ? `${data.total} entries.` : ""}</p></div>
        <a href={csvHref} className="btn-outline">Export CSV</a>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input className="field" aria-label="Search action, name, or email" placeholder="Search action, name, or email" value={f.q} onChange={(e) => set("q", e.target.value)} />
        <select className="field" aria-label="Category" value={f.group} onChange={(e) => set("group", e.target.value)}><option value="">All categories</option>{data?.groups.map((g) => <option key={g} value={g}>{g}</option>)}</select>
        <input className="field" aria-label="Actor email" placeholder="Actor email" value={f.actor} onChange={(e) => set("actor", e.target.value)} />
        <input className="field" type="date" aria-label="From date" value={f.from} onChange={(e) => set("from", e.target.value)} />
        <input className="field" type="date" aria-label="To date" value={f.to} onChange={(e) => set("to", e.target.value)} />
      </div>
      <ErrorNote text={error} />
      {loading && !data ? <Loading /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>When</th><th>Who</th><th>What</th><th>Target</th><th /></tr></thead>
            <tbody>
              {data?.items.map((i) => (
                <Fragment key={i.id}>
                  <tr>
                    <td className="whitespace-nowrap text-xs">{tgl(i.at, true)}</td>
                    <td className="text-xs">{i.actor ? <><b className="text-navy">{i.actor.name || i.actor.email}</b><br />{i.actor.email} · {i.actor.role}</> : <span className="text-ink-soft">System</span>}</td>
                    <td><b className="text-navy">{human(i.action)}</b><br /><code className="text-xs text-ink-soft">{i.action}</code></td>
                    <td className={`max-w-[260px] break-words text-xs text-ink-soft ${i.targetName ? "" : "truncate font-mono"}`} title={i.target}>{i.targetName || i.target || "-"}</td>
                    <td className="text-right">{i.meta ? <button className="text-sm font-semibold text-brand" aria-expanded={open === i.id} onClick={() => setOpen(open === i.id ? null : i.id)}>{open === i.id ? "Hide" : "Details"}</button> : null}</td>
                  </tr>
                  {open === i.id && <tr className="bg-canvas"><td colSpan={5}><pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words p-2 text-xs">{JSON.stringify(i.meta, null, 2)}</pre></td></tr>}
                </Fragment>
              ))}
              {data?.items.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-ink-soft">No entries match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex items-center justify-between text-sm text-ink-soft"><span>Page {page} of {data?.pages ?? 1}</span><div className="flex gap-2"><button className="btn-outline !min-h-[40px]" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button className="btn-outline !min-h-[40px]" disabled={page >= (data?.pages ?? 1)} onClick={() => setPage(page + 1)}>Next</button></div></div>
    </div>
  );
}
