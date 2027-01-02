"use client";

import { useState } from "react";
import { api, tgl } from "@/lib/client";
import { Modal } from "@/components/Modal";
import { ErrorNote } from "@/components/Charts";
import { askConfirm, askDanger } from "@/components/Feedback";
import { EditAccountDialog, ResetPasswordDialog, DeleteAccountDialog, CENTRAL } from "@/components/AccountDialogs";

// Akun staf (admin pusat, admin institusi, coach): dipakai di People > Coaches & admins dan di tab Admins & coaches satu institusi.
export type Staff = { id: string; name: string | null; givenName?: string; surname?: string; phone?: string; email: string; role: string; status: "active" | "invited" | "disabled"; institution: string | null; institutionId: string | null; lastLoginAt: string | null; createdAt: string; locked?: boolean };
export type StaffList = { me: string; users: Staff[] };

export const ROLE_LABEL: Record<string, string> = { admin: "Admin", academic_admin: "Academic admin", content_editor: "Question editor", inst_admin: "Institution admin", coach: "Coach" };
export const ROLE_HELP: Record<string, string> = {
  admin: "Everything: people, institutions, tests, content, and settings.",
  academic_admin: "Tests, questions, courses, classes, and scoring. Can view participants, but cannot manage accounts or settings.",
  content_editor: "Writes questions, audio, and media only.",
  inst_admin: "Sees and invites participants of one institution.",
  coach: "Sees participants of one institution and runs coaching sessions.",
};

/** Staf pusat langsung "active" saat dibuat; selama belum pernah masuk, undangannya dianggap belum dipakai. */
export const neverIn = (u: Staff) => u.status === "invited" || (u.status === "active" && CENTRAL.includes(u.role) && !u.lastLoginAt);
export type StaffState = "active" | "pending" | "locked" | "disabled";
export const staffState = (u: Staff): StaffState => (u.status === "disabled" ? "disabled" : u.locked ? "locked" : neverIn(u) ? "pending" : "active");
export const STATE_LABEL: Record<StaffState, [string, string]> = { active: ["Active", "badge-ok"], pending: ["Awaiting activation", "badge-warn"], locked: ["Locked", "badge-bad"], disabled: ["Inactive", "badge-muted"] };
export const StaffBadge = ({ u }: { u: Staff }) => { const [t, c] = STATE_LABEL[staffState(u)]; return <span className={`${c} whitespace-nowrap`}>{t}</span>; };

/** Satu dialog untuk semua aksi atas satu akun staf. */
export function StaffManageDialog({ u, me, institutions, onClose, onChanged }: { u: Staff; me: string; institutions: { id: string; name: string }[]; onClose: () => void; /** Pesan kosong: muat ulang saja, dialog tetap terbuka. */ onChanged: (msg: string) => void }) {
  const [view, setView] = useState<"main" | "edit" | "reset" | "delete">("main");
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const self = u.id === me, who = u.name ?? u.email;
  const run = async (fn: () => Promise<unknown>, msg: string) => { setBusy(true); setErr(""); try { await fn(); onChanged(msg); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  async function deactivate() {
    const reason = await askDanger(`Deactivate ${who}?`, { title: "Deactivate account", confirmLabel: "Deactivate", reason: "optional", impact: ["They are signed out and can no longer sign in.", "Their history stays, and you can activate the account again at any time.", ...(u.role === "coach" ? ["Coaching slots they already published stay open. Cancel those separately."] : [])] });
    if (reason !== null) run(() => api(`/api/admin/users/${u.id}`, { method: "PATCH", json: { status: "disabled", reason: reason || undefined } }), `${who} is now inactive.`);
  }
  async function activate() {
    if (await askConfirm(`Activate ${who} again? They can sign in right away.`, { confirmLabel: "Activate", danger: false })) run(() => api(`/api/admin/users/${u.id}`, { method: "PATCH", json: { status: "active" } }), `${who} can sign in again.`);
  }
  const back = () => setView("main");
  if (view === "edit") return <EditAccountDialog kind="internal" institutions={institutions} account={u} self={self} onClose={back} onDone={onChanged} />;
  if (view === "reset") return <ResetPasswordDialog kind="internal" account={u} onClose={() => { onChanged(""); back(); }} />;
  if (view === "delete") return <DeleteAccountDialog kind="internal" account={u} onClose={back} onDone={onChanged} />;

  const row = (k: string, v: React.ReactNode) => <div className="flex flex-wrap justify-between gap-x-4 border-b border-line py-2"><dt className="text-ink-soft">{k}</dt><dd className="min-w-0 break-words font-semibold text-navy">{v}</dd></div>;
  return (
    <Modal title={self ? "Your account" : "Manage account"} onClose={onClose}>
      <div className="flex flex-col gap-4 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0"><p className="font-display text-xl font-extrabold text-navy">{u.name ?? "(no name yet)"}</p><p className="break-all text-ink-soft">{u.email}</p></div><StaffBadge u={u} />
        </div>
        {staffState(u) === "locked" && <p className="rounded-lg bg-red-50 p-3 text-red-800">Locked after too many wrong passwords. Use Reset password to unlock the account.</p>}
        {staffState(u) === "pending" && <p className="rounded-lg bg-accent-tint p-3 text-accent-dark">{u.lastLoginAt ? "They have signed in but have not accepted the data consent yet." : "They have not signed in yet. An invitation link works for 7 days; resend it if it expired or never arrived."}</p>}
        <dl>{row("Role", ROLE_LABEL[u.role] ?? u.role)}{!CENTRAL.includes(u.role) && row("Institution", u.institution ?? "-")}{row("Phone", u.phone || "-")}{row("Last sign-in", u.lastLoginAt ? tgl(u.lastLoginAt, true) : "Never")}{row("Added", tgl(u.createdAt))}</dl>
        <ErrorNote text={err} />
        <div className="grid gap-2 sm:grid-cols-2">
          <button className="btn-outline" disabled={busy} onClick={() => setView("edit")}>{self ? "Edit name, email, phone" : "Edit details or role"}</button>
          {u.status !== "disabled" && <button className="btn-outline" disabled={busy} onClick={() => setView("reset")}>Reset password</button>}
          {neverIn(u) && !self && <button className="btn-outline" disabled={busy} onClick={() => run(() => api(`/api/admin/users/${u.id}`, { json: { action: "resend_invitation" } }), `Invitation sent again to ${u.email}.`)}>Resend invitation</button>}
          {!self && (u.status === "disabled" ? <button className="btn-solid" disabled={busy} onClick={activate}>Activate</button> : <button className="btn-outline" disabled={busy} onClick={deactivate}>Deactivate</button>)}
        </div>
        {self ? <p className="text-xs text-ink-soft">You cannot deactivate, delete, or change the role of your own account.</p>
          : <button className="self-start text-sm font-semibold text-red-700 hover:underline" disabled={busy} onClick={() => setView("delete")}>Delete this account…</button>}
      </div>
    </Modal>
  );
}
