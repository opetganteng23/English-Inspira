"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { Modal } from "@/components/Modal";
import { ErrorNote } from "@/components/Charts";

const label = "flex flex-col gap-1.5 text-sm font-semibold text-navy";

/** Staf mengganti kata sandinya sendiri (peserta memakai halaman Profil). */
export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [v, setV] = useState({ current: "", next: "", again: "" });
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (v.next !== v.again) return setErr("The two new passwords are not the same");
    setBusy(true); setErr("");
    try { await api("/api/me/password", { json: { current: v.current || undefined, password: v.next } }); setDone(true); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal title="Change password" onClose={onClose}>
      {done ? <div className="flex flex-col gap-4"><p role="status" className="rounded-lg bg-success-tint p-3 text-sm text-success">Your password has been changed. Use the new one next time you sign in.</p><button className="btn-solid self-end" onClick={onClose}>Done</button></div> : (
        <form className="flex flex-col gap-4" onSubmit={save}>
          <label className={label}>Current password<input className="field font-normal" type="password" autoComplete="current-password" autoFocus value={v.current} onChange={(e) => setV({ ...v, current: e.target.value })} /><span className="text-xs font-normal text-ink-soft">Leave empty if you always sign in with an email code and never set a password.</span></label>
          <label className={label}>New password<input className="field font-normal" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={v.next} onChange={(e) => setV({ ...v, next: e.target.value })} /><span className="text-xs font-normal text-ink-soft">At least 8 characters.</span></label>
          <label className={label}>New password again<input className="field font-normal" type="password" autoComplete="new-password" required value={v.again} onChange={(e) => setV({ ...v, again: e.target.value })} /></label>
          <ErrorNote text={err} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-solid" disabled={busy || v.next.length < 8 || !v.again}>{busy ? "Saving…" : "Change password"}</button></div>
        </form>
      )}
    </Modal>
  );
}
