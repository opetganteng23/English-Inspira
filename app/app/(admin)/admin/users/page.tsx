"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useApi } from "@/lib/useApi";
import { api, tgl } from "@/lib/client";
import { Modal } from "@/components/Modal";
import { Pager } from "@/components/Pager";
import { Loading, ErrorNote } from "@/components/Charts";
import { CENTRAL } from "@/components/AccountDialogs";
import { ROLE_HELP, ROLE_LABEL, STATE_LABEL, StaffBadge, StaffManageDialog, staffState, type Staff, type StaffList, type StaffState } from "@/components/StaffAccounts";

const label = "flex flex-col gap-1.5 text-sm font-semibold text-navy";
const SIZE = 25;
type SortKey = "name" | "role" | "login" | "added";
const time = (d: string | null) => (d ? +new Date(d) : 0);
const COMPARE: Record<SortKey, (a: Staff, b: Staff) => number> = {
  name: (a, b) => (a.name ?? a.email).localeCompare(b.name ?? b.email),
  role: (a, b) => (ROLE_LABEL[a.role] ?? "").localeCompare(ROLE_LABEL[b.role] ?? "") || (a.name ?? a.email).localeCompare(b.name ?? b.email),
  login: (a, b) => time(b.lastLoginAt) - time(a.lastLoginAt),
  added: (a, b) => time(b.createdAt) - time(a.createdAt),
};

export default function Pengguna() {
  const { data, loading, error, reload } = useApi<StaffList>("/api/admin/users");
  const insts = useApi<{ institutions: { id: string; name: string }[] }>("/api/admin/institutions");
  const institutions = insts.data?.institutions ?? [];
  const urlQ = useSearchParams().get("q") ?? ""; // ?q= dari pencarian global, juga saat halaman ini sudah terbuka
  const [f, setF] = useState({ q: urlQ, role: "", state: "", inst: "" });
  const [sort, setSort] = useState<SortKey>("added");
  const [page, setPage] = useState(1);
  const [add, setAdd] = useState(false);
  const [msg, setMsg] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => { if (urlQ) { setF({ q: urlQ, role: "", state: "", inst: "" }); setPage(1); } }, [urlQ]);
  const set = (p: Partial<typeof f>) => { setF({ ...f, ...p }); setPage(1); };

  const all = data?.users ?? [];
  const q = f.q.trim().toLowerCase();
  const rows = all.filter((u) => (!f.role || u.role === f.role) && (!f.state || staffState(u) === f.state) && (!f.inst || u.institutionId === f.inst) && (!q || `${u.name ?? ""} ${u.email}`.toLowerCase().includes(q))).sort(COMPARE[sort]);
  const pages = Math.max(1, Math.ceil(rows.length / SIZE)), cur = Math.min(page, pages);
  const filtered = !!(q || f.role || f.state || f.inst);
  const clear = () => set({ q: "", role: "", state: "", inst: "" });
  const count = (s: StaffState) => all.filter((u) => staffState(u) === s).length;
  const selected = all.find((u) => u.id === sel);
  const Th = ({ k, children }: { k: SortKey; children: string }) => <th aria-sort={sort === k ? (k === "name" || k === "role" ? "ascending" : "descending") : undefined}><button className={`inline-flex items-center gap-1 font-semibold uppercase ${sort === k ? "text-brand" : ""}`} onClick={() => { setSort(k); setPage(1); }}>{children}<span aria-hidden className="text-[10px]">{sort === k ? (k === "name" || k === "role" ? "▲" : "▼") : "↕"}</span></button></th>;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72"><h1 className="page-title">Coaches & admins</h1><p className="text-sm text-ink-soft">Staff accounts. New staff get an invitation email to create their password.</p></div>
        <button className="btn-solid" onClick={() => { setMsg(""); setAdd(true); }}>+ Add staff</button>
      </div>

      {data && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {(["", "active", "pending", "locked", "disabled"] as const).filter((s) => !s || s === "active" || s === f.state || count(s) > 0).map((s) => (
            <button key={s || "all"} aria-pressed={f.state === s} onClick={() => set({ state: s })} className={`min-h-[40px] rounded-full border px-3.5 text-sm font-semibold ${f.state === s ? "border-navy bg-navy text-white" : "border-line bg-white text-navy hover:bg-brand-tint"}`}>{s ? STATE_LABEL[s][0] : "All"} <span className={f.state === s ? "text-white/80" : "text-ink-soft"}>{s ? count(s) : all.length}</span></button>
          ))}
        </div>
      )}
      <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        <input className="field sm:max-w-xs" type="search" placeholder="Search name or email" aria-label="Search staff" value={f.q} onChange={(e) => set({ q: e.target.value })} />
        <select className="field sm:w-auto" aria-label="Role" value={f.role} onChange={(e) => set({ role: e.target.value })}><option value="">All roles</option>{Object.entries(ROLE_LABEL).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        <select className="field sm:w-auto sm:max-w-[260px]" aria-label="Institution" value={f.inst} onChange={(e) => set({ inst: e.target.value })}><option value="">All institutions</option>{institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        {filtered && <button className="min-h-[40px] px-2 text-sm font-semibold text-brand" onClick={clear}>Clear filters</button>}
      </div>
      <details className="rounded-xl border border-line bg-white px-4 py-3 text-sm">
        <summary className="cursor-pointer font-semibold text-navy">What can each role do?</summary>
        <dl className="mt-2 grid gap-2">{Object.entries(ROLE_HELP).map(([k, t]) => <div key={k}><dt className="inline font-semibold text-navy">{ROLE_LABEL[k]}: </dt><dd className="inline text-ink-soft">{t}</dd></div>)}</dl>
      </details>

      {msg && <p role="status" className="rounded-lg bg-success-tint p-3 text-sm text-success">{msg}</p>}
      <ErrorNote text={error || insts.error} />
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="table-wrap"><table>
            <thead><tr><Th k="name">Name</Th><Th k="role">Role</Th><th>Institution</th><th>Status</th><Th k="login">Last sign-in</Th><Th k="added">Added</Th><th /></tr></thead>
            <tbody>
              {rows.slice((cur - 1) * SIZE, cur * SIZE).map((u) => (
                <tr key={u.id}>
                  <td className="font-semibold text-navy">{u.name ?? "(no name yet)"}{u.id === data.me && <span className="ml-2 rounded-full bg-brand-tint px-2 py-0.5 text-xs text-brand">You</span>}<br /><span className="break-all text-xs font-normal text-ink-soft">{u.email}</span></td>
                  <td>{ROLE_LABEL[u.role] ?? u.role}</td><td>{u.institution ?? "-"}</td><td><StaffBadge u={u} /></td>
                  <td className="whitespace-nowrap">{u.lastLoginAt ? tgl(u.lastLoginAt) : "Never"}</td><td className="whitespace-nowrap">{tgl(u.createdAt)}</td>
                  <td className="text-right"><button className="btn-outline !min-h-[40px]" aria-label={`Manage ${u.name ?? u.email}`} onClick={() => { setMsg(""); setSel(u.id); }}>Manage</button></td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-ink-soft">No staff match these filters. {filtered && <button className="font-semibold text-brand" onClick={clear}>Clear filters</button>}</td></tr>}
            </tbody>
          </table></div>
          {rows.length > SIZE && <Pager page={cur} pages={pages} total={rows.length} size={SIZE} onPage={setPage} compact />}
        </>
      )}
      {selected && data && <StaffManageDialog u={selected} me={data.me} institutions={institutions} onClose={() => setSel(null)} onChanged={(m) => { if (m) { setMsg(m); setSel(null); } reload(); }} />}
      {add && <AddModal institutions={institutions} onClose={() => setAdd(false)} onSaved={(m) => { setAdd(false); setMsg(m); reload(); }} />}
    </div>
  );
}

function AddModal({ institutions, onClose, onSaved }: { institutions: { id: string; name: string }[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const [v, setV] = useState({ email: "", name: "", role: "", institutionId: "" }); // peran harus dipilih sendiri, supaya tidak ada yang jadi Admin karena lupa mengganti
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const needInst = !!v.role && !CENTRAL.includes(v.role);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const r = await api<{ resent?: boolean }>("/api/admin/users", { json: { email: v.email.trim(), name: v.name.trim() || undefined, role: v.role, institutionId: needInst ? v.institutionId : null } });
      onSaved(r.resent ? `${v.email.trim()} was already invited. The invitation was sent again; their existing role did not change.` : `Invitation sent to ${v.email.trim()}.`);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title="Add staff" onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={save}>
        <label className={label}>Email<input className="field font-normal" type="email" required autoFocus value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} /></label>
        <label className={label}>Name (optional)<input className="field font-normal" maxLength={100} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></label>
        <label className={label}>Role<select className="field font-normal" required value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}><option value="">Choose a role</option>{Object.entries(ROLE_LABEL).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          {v.role && <span className="text-xs font-normal text-ink-soft">{ROLE_HELP[v.role]}</span>}</label>
        {needInst && <label className={label}>Institution<select className="field font-normal" required value={v.institutionId} onChange={(e) => setV({ ...v, institutionId: e.target.value })}><option value="">Choose an institution</option>{institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></label>}
        <ErrorNote text={err} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-solid" disabled={busy || !v.email.trim() || !v.role || (needInst && !v.institutionId)}>{busy ? "Sending…" : "Send invitation"}</button></div>
      </form>
    </Modal>
  );
}
