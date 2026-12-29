"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { toast } from "@/components/Feedback";
import { Loading, ErrorNote } from "@/components/Charts";
import { Modal } from "@/components/Modal";

type Row = { id: string; number: number; name: string; email: string; category: string; team: "cs" | "tech"; status: string; urgent: boolean; preview: string; previewFrom: From; unread: number; lastAt: string };
type List = { open: { cs: number; tech: number; new: number }; tickets: Row[] };
type From = "user" | "staff" | "system";
type Msg = { from: From; byName: string | null; body: string; at: string };
type Ctx = {
  id: string; name: string | null; email: string; role: string; phone: string | null; status: string; institution: string | null; placed: boolean;
  seats: { test: string; session: string; opensAt: string | null; closesAt: string | null; extended: boolean }[];
  attempts: { id: string; test: string; status: string; startedAt: string; finishedAt: string | null; lastSeen: string | null }[];
};
type Detail = Pick<Row, "id" | "number" | "name" | "email" | "category" | "team" | "status" | "urgent"> & { page: string | null; userAgent: string | null; createdAt: string; signedIn: boolean; messages: Msg[]; context?: Ctx | null };

const STATUS: Record<string, [string, string]> = { new: ["New", "badge-warn"], in_progress: ["In progress", "badge-muted"], waiting: ["Waiting for user", "badge-muted"], resolved: ["Resolved", "badge-ok"] };
const TZ = "Asia/Jakarta";
const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "-");
const clock = (d: string) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
const dayKey = (d: string | number) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });
const dayName = (d: string) => (dayKey(d) === dayKey(Date.now()) ? "Today" : dayKey(d) === dayKey(Date.now() - 86_400_000) ? "Yesterday" : new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }));
const listTime = (d: string) => (dayName(d) === "Today" ? clock(d) : dayName(d));
const ago = (d: string) => { const m = Math.round((Date.now() - +new Date(d)) / 60000); return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : `${Math.floor(m / 1440)}d`; };

/** Chat terbuka disimpan di URL (?id=), jadi tautan notifikasi dan tombol kembali di HP langsung bekerja. */
function openChat(id: string | null, had: boolean) {
  const url = id ? `/admin/support?id=${id}` : "/admin/support";
  if (id && !had) window.history.pushState(null, "", url); else window.history.replaceState(null, "", url);
}

/** Jalankan ulang berkala, hanya saat tab ini sedang dilihat. */
function usePoll(fn: () => void, ms: number) {
  useEffect(() => {
    const go = () => { if (!document.hidden) fn(); };
    const iv = setInterval(go, ms);
    document.addEventListener("visibilitychange", go);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", go); };
  }, [fn, ms]);
}

/** Support (8.4) bergaya aplikasi chat: daftar percakapan di kiri, isi di kanan; di layar sempit bergantian satu layar penuh. */
export default function SupportDesk() {
  const sel = useSearchParams().get("id");
  const [team, setTeam] = useState<"" | "cs" | "tech">("");
  const [status, setStatus] = useState("open");
  const [q, setQ] = useState("");
  const [list, setList] = useState<List | null>(null);
  const [err, setErr] = useState("");
  const drafts = useRef<Record<string, string>>({}); // balasan yang belum terkirim tetap ada saat berpindah chat

  const url = `/api/admin/support?team=${team}&status=${status}&q=${encodeURIComponent(q)}`;
  const now = useRef(url);
  now.current = url;
  const load = useCallback(() => {
    api<List>(url, { silent: true }).then((d) => { if (now.current === url) { setList(d); setErr(""); } }).catch((e) => { if (now.current === url) setErr((e as Error).message); });
  }, [url]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  usePoll(load, 10_000);

  const count = { "": list ? list.open.cs + list.open.tech : null, cs: list?.open.cs ?? null, tech: list?.open.tech ?? null };
  return (
    <div className="grid min-h-0 flex-1 bg-white lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
      <section aria-label="Conversations" className={`min-h-0 flex-col border-line lg:flex lg:border-r ${sel ? "hidden" : "flex"}`}>
        <div className="flex flex-col gap-3 border-b border-line p-4">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-display text-2xl font-extrabold text-navy">Support</h1>
            <select className="field !h-10 !w-auto max-w-[170px] text-sm" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="open">All open</option><option value="new">New</option><option value="in_progress">In progress</option><option value="waiting">Waiting for user</option><option value="resolved">Resolved</option>
            </select>
          </div>
          <input type="search" className="field !h-10 !rounded-full" placeholder="Name, email, or number" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search conversations" />
          <div role="group" aria-label="Team" className="flex gap-2">
            {([["", "All"], ["cs", "CS"], ["tech", "Technical"]] as const).map(([k, l]) => (
              <button key={k} aria-pressed={team === k} onClick={() => setTeam(k)} className={`min-h-[36px] rounded-full px-3.5 text-sm font-semibold ${team === k ? "bg-navy text-white" : "bg-canvas text-ink-soft hover:bg-brand-tint"}`}>{l}{count[k] !== null && ` ${count[k]}`}</button>
            ))}
          </div>
        </div>
        {err && <div className="p-3"><ErrorNote text={err} /></div>}
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {!list && !err && <li className="p-4"><Loading /></li>}
          {list?.tickets.map((t) => (
            <li key={t.id}>
              <button onClick={() => openChat(t.id, !!sel)} aria-current={sel === t.id || undefined} className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-canvas ${sel === t.id ? "!bg-brand-tint" : ""}`}>
                <Avatar name={t.name} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-baseline gap-2"><b className="truncate text-[15px] font-semibold text-navy">{t.name}</b><span className={`ml-auto shrink-0 text-xs ${t.unread ? "font-semibold text-brand" : "text-ink-soft"}`}>{listTime(t.lastAt)}</span></span>
                  <span className="flex items-center gap-2">
                    <span className={`truncate text-sm ${t.unread ? "font-medium text-ink" : "text-ink-soft"}`}>{t.previewFrom === "staff" ? "Support: " : ""}{t.preview}</span>
                    {t.unread > 0 && <span aria-label={`${t.unread} waiting for a reply`} className="ml-auto flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">{t.unread}</span>}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-ink-soft"><span className="truncate">{t.category} · #{t.number}</span>{t.urgent && <span className="badge-bad !py-0.5">Urgent</span>}</span>
                </span>
              </button>
            </li>
          ))}
          {list && list.tickets.length === 0 && <li className="p-8 text-center text-sm text-ink-soft">{q ? "No conversation matches your search." : "No conversations here."}</li>}
        </ul>
      </section>
      {sel
        ? <Chat key={sel} id={sel} drafts={drafts.current} onBack={() => openChat(null, true)} onChanged={load} />
        : <div className="hidden items-center justify-center bg-canvas p-10 text-center text-sm text-ink-soft lg:flex">Choose a conversation to read and reply.</div>}
    </div>
  );
}

function Avatar({ name }: { name: string }) {
  const i = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-mist text-sm font-bold text-navy">{i}</span>;
}

const ICON = "flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy hover:bg-canvas";

function Chat({ id, drafts, onBack, onChanged }: { id: string; drafts: Record<string, string>; onBack: () => void; onChanged: () => void }) {
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState("");
  const [text, setText] = useState(drafts[id] ?? "");
  const [note, setNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const stick = useRef(true); // tetap di pesan terbaru kecuali admin sedang membaca ke atas

  const load = useCallback((lite = false) => api<Detail>(`/api/admin/support/${id}${lite ? "?lite=1" : ""}`, { silent: true })
    .then((x) => { setD((o) => ({ ...o, ...x })); setErr(""); }).catch((e) => setErr((e as Error).message)), [id]);
  const refresh = useCallback(() => { load(true); }, [load]);
  useEffect(() => { load(); }, [load]);
  usePoll(refresh, 5_000);

  const n = d?.messages.length ?? 0;
  useLayoutEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [n]);
  useLayoutEffect(() => { const a = area.current; if (a) { a.style.height = "auto"; a.style.height = `${Math.min(a.scrollHeight + 2, 140)}px`; } }, [text, n]);
  const write = (v: string) => { setText(v); drafts[id] = v; };
  const closeInfo = useCallback(() => setInfo(false), []);

  async function patch(body: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try { await api(`/api/admin/support/${id}`, { method: "PATCH", json: body, silent: true }); if (ok) toast(ok); await load(true); onChanged(); return true; }
    catch (e) { toast((e as Error).message, "error"); return false; } finally { setBusy(false); }
  }
  async function send() {
    const body = text.trim();
    if (!body || busy) return;
    stick.current = true;
    if (await patch(note ? { note: body } : { reply: body })) { write(""); setNote(false); area.current?.focus(); }
  }

  const back = <button className={`${ICON} -ml-2 lg:hidden`} onClick={onBack} aria-label="Back to conversations"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M15 18l-6-6 6-6" /></svg></button>;
  if (!d) return <section className="p-4">{back}{err ? <ErrorNote text={err} /> : <Loading />}</section>;
  const max = note ? 2000 : 4000;
  return (
    <section aria-label={`Conversation with ${d.name}`} className="flex min-h-0 min-w-0 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-3 py-2 sm:px-4">
        {back}
        <Avatar name={d.name} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-navy">{d.name}</h2>
          <p className="truncate text-xs text-ink-soft">{d.category} · #{d.number}<span className="sm:hidden"> · {STATUS[d.status][0]}</span></p>
        </div>
        {d.urgent && <span className="badge-bad hidden sm:inline-block">Urgent</span>}
        <span className={`${STATUS[d.status][1]} hidden shrink-0 sm:inline-block`}>{STATUS[d.status][0]}</span>
        <div className="flex shrink-0">
          <button className={ICON} onClick={() => setInfo(true)} aria-label="About the sender" title="About the sender" aria-haspopup="dialog"><span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-current text-sm font-bold leading-none">?</span></button>
          <Actions d={d} busy={busy} patch={patch} />
        </div>
      </header>

      <div ref={box} tabIndex={0} role="log" aria-label="Messages" onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 80; }} className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-canvas px-3 py-4 sm:px-6">
        <ol className="mx-auto flex max-w-4xl flex-col">
          {d.messages.map((m, i) => <Bubble key={i} m={m} prev={d.messages[i - 1]} />)}
        </ol>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); send(); }} className={`border-t border-line px-3 py-2.5 sm:px-4 ${note ? "bg-accent-tint" : "bg-white"}`}>
        {note && <p className="mb-1.5 text-xs font-semibold text-accent-dark">Internal note. Only staff see this.</p>}
        <div className="flex items-end gap-2">
          <button type="button" aria-pressed={note} aria-label="Internal note" title="Internal note" onClick={() => { setNote(!note); area.current?.focus(); }} className={`${ICON} ${note ? "!bg-accent text-navy" : ""}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
          </button>
          <textarea ref={area} rows={1} className="field !h-11 min-w-0 flex-1 resize-none !rounded-3xl !px-4 !py-2.5" maxLength={max} value={text} onChange={(e) => write(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { e.preventDefault(); send(); } }}
            aria-label={note ? "Internal note" : "Reply"} placeholder={note ? "Write a note" : "Write a reply"} />
          <button aria-label={note ? "Save note" : "Send reply"} disabled={busy || !text.trim()} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-white hover:bg-brand-dark disabled:bg-mist disabled:text-ink-soft">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M3.4 20.4 21 12 3.4 3.6 3 10l11 2-11 2z" /></svg>
          </button>
        </div>
      </form>
      {info && <Modal title="About the sender" onClose={closeInfo}><Sender d={d} /></Modal>}
    </section>
  );
}

function Bubble({ m, prev }: { m: Msg; prev?: Msg }) {
  const newDay = !prev || dayKey(prev.at) !== dayKey(m.at);
  const first = newDay || prev!.from !== m.from || prev!.byName !== m.byName;
  const isNote = m.from === "system" && m.body.startsWith("Internal note: ");
  const event = m.from === "system" && !isNote && m.byName !== "AI help";
  const side = m.from === "staff" ? "self-end rounded-tr-md bg-[#D5E4F8]" : isNote ? "self-end rounded-tr-md bg-accent-tint ring-1 ring-accent/50" : "self-start rounded-tl-md bg-white ring-1 ring-line";
  const label = isNote ? `Internal note · ${m.byName ?? "Staff"}` : m.from === "system" ? "AI help before this request" : m.from === "staff" ? m.byName ?? "Support" : null;
  return (
    <>
      {newDay && <li className="my-3 self-center rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-soft ring-1 ring-line">{dayName(m.at)}</li>}
      {event
        ? <li className="my-2 max-w-full self-center rounded-2xl px-3 py-1 text-center text-xs text-ink-soft">{m.body} · {clock(m.at)}</li>
        : (
          <li className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[15px] text-ink sm:max-w-[70%] ${first ? "mt-3" : "mt-1"} ${side}`}>
            {first && label && <p className="text-xs font-semibold text-ink-soft">{label}</p>}
            <p className="whitespace-pre-line break-words [overflow-wrap:anywhere]">{isNote ? m.body.slice(15) : m.body}</p>
            <p className="mt-0.5 text-right text-[11px] leading-none text-ink-soft">{clock(m.at)}</p>
          </li>
        )}
    </>
  );
}

/** Menu titik tiga: status, pindah tim, tanda urgent. */
function Actions({ d, busy, patch }: { d: Detail; busy: boolean; patch: (b: Record<string, unknown>, ok?: string) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [open]);
  const run = (b: Record<string, unknown>, ok: string) => { setOpen(false); btn.current?.focus(); patch(b, ok); };
  const item = "flex min-h-[44px] w-full items-center justify-between gap-3 px-4 text-left text-sm font-medium text-ink hover:bg-canvas disabled:opacity-60";
  const other = d.team === "cs" ? "tech" : "cs";
  return (
    <div ref={wrap} className="relative">
      <button ref={btn} className={ICON} aria-label="Conversation actions" aria-expanded={open} onClick={() => setOpen(!open)}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg></button>
      {open && (
        <div className="absolute right-0 top-12 z-30 w-60 overflow-hidden rounded-2xl border border-line bg-white py-2 shadow-lg">
          <p className="px-4 pb-1 pt-1 text-xs font-semibold text-ink-soft">Status</p>
          {Object.entries(STATUS).map(([k, [l]]) => <button key={k} className={item} disabled={busy} aria-pressed={d.status === k} onClick={() => run({ status: k }, "Status updated")}>{l}{d.status === k && <span aria-hidden className="font-bold text-brand">✓</span>}</button>)}
          <div className="my-2 border-t border-line" />
          <button className={item} disabled={busy} onClick={() => run({ team: other }, "Moved")}>Move to {other === "tech" ? "Technical" : "CS"}</button>
          <button className={item} disabled={busy} onClick={() => run({ urgent: !d.urgent }, d.urgent ? "Urgent removed" : "Marked urgent")}>{d.urgent ? "Remove urgent" : "Mark urgent"}</button>
        </div>
      )}
    </div>
  );
}

/** Popup "About the sender" (8.5): profil, jadwal, tes terakhir, dan jalan ke tindakan admin. */
function Sender({ d }: { d: Detail }) {
  const c = d.context;
  return (
    <div className="flex flex-col gap-5 text-sm">
      <div className="flex items-center gap-3">
        <Avatar name={d.name} />
        <div className="min-w-0"><p className="font-semibold text-navy">{c?.name ?? d.name}</p><p className="break-words text-ink-soft">{d.email}{d.signedIn ? "" : " · not signed in"}</p>{c?.phone && <p className="text-ink-soft">{c.phone}</p>}</div>
      </div>
      {!c ? <p className="text-ink-soft">No account found for this email.</p> : <>
        <p className="text-ink-soft">{c.role === "inst_admin" ? "Institution" : c.role[0].toUpperCase() + c.role.slice(1)}{c.institution ? ` · ${c.institution}` : ""} · {c.status}</p>
        <div><h3 className="font-semibold text-navy">Test schedule</h3>{c.seats.length ? <ul className="mt-1 flex flex-col gap-2">{c.seats.map((s, i) => <li key={i}><b className="font-semibold">{s.test}</b> · {s.session}<br /><span className="text-ink-soft">{when(s.opensAt)} – {when(s.closesAt)}{s.extended ? " · extended" : ""}</span></li>)}</ul> : <p className="text-ink-soft">No seat.</p>}</div>
        <div><h3 className="font-semibold text-navy">Recent tests</h3>{c.attempts.length ? <ul className="mt-1 flex flex-col gap-2">{c.attempts.map((a) => <li key={a.id}><b className="font-semibold">{a.test}</b> · {a.status === "submitted" ? "finished" : "in progress"}<br /><span className="text-ink-soft">started {when(a.startedAt)}{a.status !== "submitted" && a.lastSeen ? ` · last signal ${ago(a.lastSeen)} ago` : ""}</span>{a.status !== "submitted" && <> · <Link className="font-semibold text-brand" href={`/admin/proctoring/${a.id}`}>Trace</Link></>}</li>)}</ul> : <p className="text-ink-soft">No attempts.</p>}</div>
        {c.role === "participant" && <Link className="btn-solid self-start" href={`/admin/participants/${c.id}#admin-actions`}>Reschedule, extend, reset…</Link>}
      </>}
      <p className="break-words border-t border-line pt-3 text-xs text-ink-soft">First message {when(d.createdAt)} WIB{d.page && <><br />Sent from {d.page}</>}{d.userAgent && <><br />{d.userAgent}</>}</p>
    </div>
  );
}
