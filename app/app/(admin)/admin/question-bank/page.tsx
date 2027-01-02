"use client";

import { useCallback, useEffect, useState } from "react";
import { askConfirm } from "@/components/Feedback";
import { AiQuestionDialog } from "@/components/AiQuestionDialog";
import { ContentFlow } from "@/components/ContentFlow";
import { Loading, ErrorNote } from "@/components/Charts";
import { Modal } from "@/components/Modal";
import { Pager } from "@/components/Pager";
import { QuestionEditor, emptyQuestion, loadQuestion, type Form } from "@/components/QuestionEditor";
import { GroupDialog, GroupsDialog, groupName, type Group } from "@/components/QuestionGroups";
import { QuestionImportDialog } from "@/components/QuestionImportDialog";
import { QuestionPreviewDialog } from "@/components/QuestionPreviewDialog";
import { QuestionTypesDialog, CATEGORY, type QType } from "@/components/QuestionTypesDialog";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";

type Row = { _id: string; section: string; type: string; stem: string; status: string; difficulty: string; groupId?: string; groupTitle?: string; issues?: string[] };
type Data = { items: Row[]; total: number; pages: number; role: string; canGroup: boolean };
type Bulk = "publish" | "draft" | "archive" | "set_group";
const EMPTY = { section: "", type: "", status: "", q: "", groupId: "" };
const BADGE: Record<string, string> = { published: "badge-ok", archived: "badge-muted", draft: "badge-warn", review: "badge-warn" };
const many = (n: number) => `${n} question${n === 1 ? "" : "s"}`;

export default function BankSoal() {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(25);
  const [f, setF] = useState(EMPTY);
  const [qInput, setQInput] = useState("");
  const [types, setTypes] = useState<QType[]>([]);
  const [secCounts, setSecCounts] = useState<Record<string, number>>({});
  const [groups, setGroups] = useState<Group[]>([]);
  const [reviewCount, setReviewCount] = useState(0);
  const [err, setErr] = useState("");
  const [note, setNote] = useState<{ text: string; skipped: { stem: string; reason: string }[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<Form | null>(null);
  const [view, setView] = useState<Form | null>(null);
  const [dlg, setDlg] = useState<null | "types" | "ai" | "import" | "groups" | "link">(null);
  const [group, setGroup] = useState<{ id?: string; section?: string; pick?: (id: string) => void } | null>(null);

  const sp = new URLSearchParams({ page: String(page), size: String(size) });
  Object.entries(f).forEach(([k, v]) => v && sp.set(k, v));
  const { data, loading, error, reload } = useApi<Data>(`/api/admin/questions?${sp}`);
  const rows = data?.items ?? [];
  const canPublish = !!data && data.role !== "content_editor", canGroup = !!data?.canGroup;
  const may = (r: { status: string }) => canPublish || ["draft", "review"].includes(r.status);

  const set = (patch: Partial<typeof EMPTY>) => { setF((x) => ({ ...x, ...patch })); setPage(1); };
  useEffect(() => { const t = setTimeout(() => { if (qInput !== f.q) set({ q: qInput }); }, 350); return () => clearTimeout(t); }, [qInput, f.q]);
  useEffect(() => { setPicked(new Set()); if (data && page > data.pages) setPage(data.pages); }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadTypes = useCallback(() => api("/api/admin/question-types").then((d) => { setTypes(d.types); setSecCounts(d.sectionCounts); }).catch(() => {}), []);
  const loadGroups = useCallback(() => api("/api/admin/groups").then((d) => setGroups(d.groups)).catch(() => {}), []);
  useEffect(() => {
    if (!data) return;
    loadTypes(); // jumlah per kategori ikut berubah setelah simpan, impor, atau hapus
    if (data.canGroup) loadGroups();
    api("/api/admin/questions?status=review&size=1").then((d) => setReviewCount(d.total ?? 0)).catch(() => {});
  }, [data, loadTypes, loadGroups]);

  const act = async (fn: () => Promise<unknown>) => { setBusy(true); setErr(""); setNote(null); try { await fn(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const open = (r: { _id: string; status: string }) => act(async () => { const q = await loadQuestion(r._id); if (may(r)) setForm(q); else setView(q); });
  const bulk = (action: Bulk, ids: string[], groupId?: string) => act(async () => {
    const d = await api<{ done: number; skipped: { stem: string; reason: string }[] }>("/api/admin/questions/bulk", { json: { ids, action, groupId }, silent: true });
    const verb = { publish: "published", draft: "moved back to draft", archive: "archived", set_group: "linked" }[action];
    setNote({ text: `${many(d.done)} ${verb}${d.skipped.length ? `, ${d.skipped.length} skipped` : ""}.`, skipped: d.skipped });
    setDlg(null); reload();
  });
  async function ask(action: Bulk, ids: string[]) {
    const n = many(ids.length);
    const [title, text, label] = action === "publish" ? [`Publish ${n}?`, "Published questions can be added to tests and appear in practice. Check the answer keys first.", "Publish"]
      : action === "draft" ? [`Move ${n} back to draft?`, "They can no longer be added to tests. Tests that already use them keep them.", "Move to draft"]
      : [`Archive ${n}?`, "They are hidden from test building and practice. Tests that already use them keep them. You can publish them again later.", "Archive"];
    if (await askConfirm(text, { title, confirmLabel: label, danger: false })) bulk(action, ids);
  }
  const duplicate = (id: string) => act(async () => { const d = await api(`/api/admin/questions/${id}/duplicate`, { method: "POST" }); reload(); setForm(await loadQuestion(d.id)); });
  async function remove(r: Row) {
    if (await askConfirm(`"${r.stem.slice(0, 120)}" and its history are removed from the bank. This cannot be undone. Archive it instead if you may need it later.`, { title: "Delete this question?", confirmLabel: "Delete", danger: true })) act(async () => { await api(`/api/admin/questions/${r._id}`, { method: "DELETE" }); reload(); });
  }

  const gmap = new Map(groups.map((g) => [g.id, g]));
  const filtered = Object.values(f).some(Boolean);
  const sel = [...picked], allOn = rows.length > 0 && rows.every((r) => picked.has(r._id));
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Question Bank</h1>
          <p className="text-sm text-ink-soft">{canPublish || !data ? "Questions for tests, unit quizzes, and practice. Only published questions can be used." : "Write questions and send them for review. An academic admin publishes them."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setDlg("import")} className="btn-outline">Import file</button>
          <button onClick={() => setForm(emptyQuestion(f.section || "structure"))} className="btn-solid">+ New question</button>
        </div>
      </div>
      {canPublish && <ContentFlow step={1} />}
      <div className="-mt-1 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-brand">
        {canGroup && <button onClick={() => setDlg("groups")}>Audio and passages</button>}
        <button onClick={() => setDlg("types")}>Question types</button>
        <button onClick={() => setDlg("ai")}>Draft with AI</button>
        <a href={`/api/admin/questions/export?${new URLSearchParams(Object.entries(f).filter(([k, v]) => v && k !== "q" && k !== "groupId"))}`}>Export CSV</a>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-white p-1 text-sm" role="tablist" aria-label="Category">
        {[["", "All"], ...Object.entries(CATEGORY)].map(([k, n]) => (
          <button key={k || "all"} role="tab" aria-selected={f.section === k} onClick={() => set({ section: k, type: "", groupId: "" })}
            className={`flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 font-semibold transition ${f.section === k ? "bg-navy text-white" : "text-ink-soft hover:bg-canvas"}`}>
            {n}<span className={`rounded-full px-2 py-0.5 text-xs ${f.section === k ? "bg-white/20" : "bg-canvas"}`}>{k ? secCounts[k] ?? 0 : Object.values(secCounts).reduce((x, y) => x + y, 0)}</span>
          </button>
        ))}
      </div>

      {reviewCount > 0 && f.status !== "review" && (
        <button onClick={() => { setQInput(""); setF({ ...EMPTY, status: "review" }); setPage(1); }} className="flex items-center justify-between gap-3 rounded-xl border border-accent bg-accent-tint px-4 py-3 text-left text-sm font-semibold text-accent-dark hover:brightness-95">
          <span>{many(reviewCount)} waiting for review</span><span className="shrink-0">Open</span>
        </button>
      )}
      <div className="grid gap-3 sm:flex sm:flex-wrap">
        <input className="field sm:max-w-xs" placeholder="Search question text" aria-label="Search question text" value={qInput} onChange={(e) => setQInput(e.target.value)} />
        <select className="field sm:w-auto sm:max-w-xs" aria-label="Question type" value={f.type} onChange={(e) => set({ type: e.target.value })}>
          <option value="">All types</option>
          {types.filter((t) => !f.section || t.section === f.section).map((t) => <option key={t.id} value={t.name}>{f.section ? t.name : `${CATEGORY[t.section]}: ${t.name}`} ({t.count})</option>)}
        </select>
        <select className="field sm:w-auto" aria-label="Status" value={f.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">All statuses</option><option value="draft">Draft</option><option value="review">Review</option><option value="published">Published</option><option value="archived">Archived</option>
        </select>
        {filtered && <button className="text-left text-sm font-semibold text-brand" onClick={() => { setQInput(""); setF(EMPTY); setPage(1); }}>Clear filters</button>}
      </div>
      {f.groupId && <p className="rounded-lg bg-brand-tint px-4 py-3 text-sm text-navy">Showing questions that share <b>{gmap.has(f.groupId) ? groupName(gmap.get(f.groupId)!) : "one audio or passage"}</b>.</p>}

      <ErrorNote text={err || error} />
      {note && (
        <div role="status" className="rounded-lg bg-success-tint p-3 text-sm text-success"><p>{note.text}</p>
          {note.skipped.length > 0 && <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-5 text-ink">{note.skipped.map((x, i) => <li key={i}>{x.stem}: {x.reason}</li>)}</ul>}</div>
      )}

      {canPublish && rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <label className="mr-2 flex min-h-[40px] items-center gap-2 font-semibold text-navy"><input type="checkbox" className="h-5 w-5" checked={allOn} onChange={() => setPicked(allOn ? new Set() : new Set(rows.map((r) => r._id)))} />{sel.length ? `${sel.length} selected` : "Select all on this page"}</label>
          {sel.length > 0 && <>
            <button className="btn-outline !min-h-[40px]" disabled={busy} onClick={() => ask("publish", sel)}>Publish</button>
            <button className="btn-outline !min-h-[40px]" disabled={busy} onClick={() => ask("draft", sel)}>Move to draft</button>
            <button className="btn-outline !min-h-[40px]" disabled={busy} onClick={() => ask("archive", sel)}>Archive</button>
            {canGroup && <button className="btn-outline !min-h-[40px]" disabled={busy} onClick={() => setDlg("link")}>Link to audio / passage</button>}
          </>}
        </div>
      )}

      {loading && !data ? <Loading /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Question</th><th>Category</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id} className={picked.has(r._id) ? "!bg-brand-tint/50" : ""}>
                  <td className="sm:max-w-md">
                    <div className="flex items-start gap-3">
                      {canPublish && <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" aria-label={`Select: ${r.stem.slice(0, 60)}`} checked={picked.has(r._id)} onChange={() => toggle(r._id)} />}
                      <div className="min-w-0">
                        <button className="line-clamp-2 text-left font-semibold text-navy hover:text-brand" onClick={() => open(r)}>{r.stem}</button>
                        {r.groupTitle && <p className="truncate text-xs text-ink-soft">{r.groupTitle}</p>}
                        <p className="text-xs text-ink-soft sm:hidden">{CATEGORY[r.section]} · {r.type}</p>
                        {!!r.issues?.length && <p className="mt-1 flex flex-wrap gap-1">{r.issues.map((x) => <span key={x} className="rounded-full bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent-dark">{x}</span>)}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="max-sm:!hidden"><span className="font-semibold text-navy">{CATEGORY[r.section]}</span><br /><span className="text-xs text-ink-soft">{r.type}</span></td>
                  <td><span className={BADGE[r.status] ?? "badge-muted"}>{r.status}</span></td>
                  <td>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold sm:justify-end">
                      {canPublish && r.status === "review" && <><button className="text-success" disabled={busy} onClick={() => bulk("publish", [r._id])}>Approve</button><button className="text-accent-dark" disabled={busy} onClick={() => bulk("draft", [r._id])}>Send back</button></>}
                      <button className="text-brand" disabled={busy} onClick={() => open(r)}>{may(r) ? "Edit" : "View"}</button>
                      <button className="text-brand" disabled={busy} onClick={() => duplicate(r._id)}>Duplicate</button>
                      {canPublish && <button className="text-red-700" disabled={busy} onClick={() => remove(r)}>Delete</button>}
                    </div>
                  </td>
                </tr>
              ))}
              {data && rows.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-ink-soft">{filtered ? "No questions match these filters." : "No questions yet. Click “+ New question” or import a file."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {data && data.total > 0 && <Pager page={page} pages={data.pages} total={data.total} size={size} onPage={setPage} onSize={(n) => { setSize(n); setPage(1); }} />}

      {form && <QuestionEditor key={form.id ?? "new"} form={form} types={types} groups={groups} canPublish={canPublish} canGroup={canGroup} onTypesChanged={loadTypes} onGroupAdded={loadGroups} onClose={() => setForm(null)}
        onSaved={(again) => { if (!again) setForm(null); reload(); }} onNewGroup={(section, pick) => setGroup({ section, pick })} />}
      {view && <QuestionPreviewDialog q={view} onClose={() => setView(null)} />}
      {dlg === "types" && <QuestionTypesDialog types={types} onClose={() => setDlg(null)} onChanged={() => { loadTypes(); reload(); }} />}
      {dlg === "ai" && <AiQuestionDialog types={types} onClose={() => { setDlg(null); reload(); }} onSaved={() => { setDlg(null); reload(); }} />}
      {dlg === "import" && <QuestionImportDialog onClose={(imported) => { setDlg(null); if (imported) reload(); }} />}
      {dlg === "groups" && <GroupsDialog groups={groups} onClose={() => setDlg(null)} onChanged={loadGroups} onNew={() => setGroup({ section: f.section || "reading" })} onEdit={(id) => setGroup({ id })} onShow={(g) => { setDlg(null); setQInput(""); setF({ ...EMPTY, section: g.section, groupId: g.id }); setPage(1); }} />}
      {dlg === "link" && <LinkDialog count={sel.length} groups={groups} sections={new Set(rows.filter((r) => picked.has(r._id)).map((r) => r.section))} busy={busy} onClose={() => setDlg(null)} onNew={(pick) => setGroup({ section: rows.find((r) => picked.has(r._id))?.section, pick })} onLink={(id) => bulk("set_group", sel, id)} />}
      {group && <GroupDialog id={group.id} section={group.section} onClose={() => setGroup(null)} onSaved={async (id) => { await loadGroups(); group.pick?.(id); setGroup(null); }} />}
    </div>
  );
}

function LinkDialog({ count, groups, sections, busy, onClose, onNew, onLink }: { count: number; groups: Group[]; sections: Set<string>; busy: boolean; onClose: () => void; onNew: (pick: (id: string) => void) => void; onLink: (id: string) => void }) {
  const [id, setId] = useState("");
  const list = groups.filter((g) => sections.has(g.section));
  return (
    <Modal title={`Link ${many(count)}`} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-soft">{sections.size > 1 ? "You selected more than one category. Only questions in the same category as the audio or passage are linked; the rest are skipped." : "If a question already has an audio or passage, it is replaced with this one."}</p>
        <div className="flex gap-2">
          <select className="field min-w-0" aria-label="Audio or passage" value={id} onChange={(e) => setId(e.target.value)}><option value="">Choose an audio or passage</option>{list.map((g) => <option key={g.id} value={g.id}>{CATEGORY[g.section]}: {groupName(g)}</option>)}</select>
          <button className="btn-outline shrink-0" onClick={() => onNew(setId)}>+ New</button>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-solid" disabled={!id || busy} onClick={() => onLink(id)}>Link</button></div>
      </div>
    </Modal>
  );
}
