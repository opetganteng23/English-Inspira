"use client";

import { useEffect, useState } from "react";
import { Modal } from "@/components/Modal";
import { Pager } from "@/components/Pager";
import { Loading, ErrorNote } from "@/components/Charts";
import { api } from "@/lib/client";
import { useApi } from "@/lib/useApi";

export type T = { id: string; name: string; kind: string; active: boolean; archived?: boolean; updatedAt?: string; testMode?: boolean; questions: number; perSection: Record<string, number>; usedIn: string | null; durationSec: number; attempts: number };
type QRow = { _id: string; section: string; type: string; stem: string; status: string; difficulty: string; groupId?: string; groupTitle?: string };
export type Sec = { name: string; durationSec: number; questionIds: string[] };
export type Draft = { id?: string; name: string; kind: string; levelId: string; active: boolean; testMode: boolean; resultDelayMin: number; sections: Sec[]; attempts: number; shuffleQuestions: boolean; shuffleWithinParts: boolean; shuffleOptions: boolean; secureMode: boolean; screenWatch: boolean; maxAttempts: number; scoringProfileId: string };

export const SECTION: Record<string, string> = { listening: "Listening", structure: "Structure & WE", reading: "Reading" };
export const KIND: Record<string, string> = { placement: "Placement", sim: "Simulation", final: "Final Test", practice: "Practice", quiz: "Unit quiz", section: "Section test" };
const KIND_INFO: Record<string, string> = {
  placement: "First test. Taken once and sets the participant's level.", sim: "Full practice run in the official format.", final: "The official test.",
  practice: "Extra practice test, can be repeated.", quiz: "Short quiz at the end of a unit.", section: "One EPTA part, taken at the end of a course.",
};
/** Durasi awal (menit): format resmi untuk tes, lebih singkat untuk kuis unit. */
const MINUTES = (kind: string): Record<string, number> => (kind === "quiz" ? { listening: 10, structure: 10, reading: 10 } : { listening: 35, structure: 25, reading: 55 });
/** Tes jenis ini milik program belajar (dipasang di unit atau course), bukan tes terjadwal. */
export const LEARNING_KINDS = ["quiz", "section"];
export const count = (d: { sections: Sec[] }) => d.sections.reduce((a, s) => a + s.questionIds.length, 0);

/** Ketiga bagian selalu tersedia di editor; yang kosong tidak ikut disimpan. */
const allSections = (kind: string, saved: Sec[]): Sec[] => Object.keys(SECTION).map((name) => saved.find((s) => s.name === name) ?? { name, durationSec: MINUTES(kind)[name] * 60, questionIds: [] })
  .sort((a, b) => { const i = (n: string) => { const k = saved.findIndex((s) => s.name === n); return k < 0 ? 99 : k; }; return i(a.name) - i(b.name); });

export type TestMeta = { archived?: boolean; updatedAt?: string; createdAt?: string; scheduled?: boolean; usedIn?: string | null };
export async function loadDraft(id: string): Promise<{ draft: Draft; meta: TestMeta }> {
  const t = await api(`/api/admin/tests/${id}`);
  return { meta: t, draft: { id, name: t.name, kind: t.kind, levelId: t.levelId ? String(t.levelId) : "", active: t.active, testMode: !!t.testMode, resultDelayMin: t.resultDelayMin ?? 0, attempts: t.attempts, scoringProfileId: t.scoringProfileId ? String(t.scoringProfileId) : "", shuffleQuestions: !!t.shuffleQuestions, shuffleWithinParts: !!t.shuffleWithinParts, secureMode: !!t.secureMode, screenWatch: !!t.screenWatch, shuffleOptions: !!t.shuffleOptions, maxAttempts: t.maxAttempts ?? 0, sections: allSections(t.kind, t.sections.map((s: Sec) => ({ name: s.name, durationSec: s.durationSec, questionIds: s.questionIds.map(String) }))) } };
}
export async function saveDraft(v: Omit<Draft, "attempts">): Promise<string> {
  const d = await api(v.id ? `/api/admin/tests/${v.id}` : "/api/admin/tests", { method: v.id ? "PATCH" : "POST", json: {
    name: v.name, kind: v.kind, levelId: (v.kind !== "placement" && v.levelId) || null, active: v.active, testMode: v.testMode, resultDelayMin: Math.min(1440, v.resultDelayMin), scoringProfileId: v.scoringProfileId || null,
    shuffleQuestions: v.shuffleQuestions, shuffleWithinParts: v.shuffleWithinParts, shuffleOptions: v.shuffleOptions, secureMode: v.secureMode, screenWatch: v.screenWatch, maxAttempts: v.maxAttempts, sections: v.sections.filter((s) => s.questionIds.length),
  } });
  return v.id ?? d.id;
}

const label = "flex flex-col gap-1.5 text-sm font-semibold text-navy";
const help = "text-xs font-normal text-ink-soft";

/** Langkah pertama: nama dan jenis saja. Soal dan aturan diisi di halaman tesnya. */
export function NewTestDialog({ kinds, initialKind, onClose, onCreated }: { kinds: string[]; initialKind: string; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState(initialKind);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    // Buku handoff A-08: tes awal, simulasi, dan tes resmi satu arah (secure mode). Admin masih bisa mematikannya.
    try { onCreated(await saveDraft({ name, kind, levelId: "", active: false, testMode: true, resultDelayMin: 0, scoringProfileId: "", shuffleQuestions: false, shuffleWithinParts: false, shuffleOptions: false, secureMode: ["placement", "sim", "final"].includes(kind), screenWatch: false, maxAttempts: 0, sections: [] })); }
    catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title={kinds.includes("quiz") ? "New quiz" : "New test"} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={create}>
        <label className={label}>Name<input className="field font-normal" autoFocus required maxLength={120} placeholder={kind === "quiz" ? "e.g. Unit 1 quiz: subject-verb agreement" : "e.g. Simulation 1, January 2027"} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <fieldset className="flex flex-col gap-2"><legend className="mb-1.5 text-sm font-semibold text-navy">Type</legend>
          {kinds.map((k) => (
            <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${kind === k ? "border-brand bg-brand-tint" : "border-line"}`}>
              <input type="radio" name="kind" className="mt-0.5 h-4 w-4" checked={kind === k} onChange={() => setKind(k)} /><span><b className="text-navy">{KIND[k]}</b><span className="block text-xs text-ink-soft">{KIND_INFO[k]}</span></span>
            </label>
          ))}
        </fieldset>
        <p className="text-sm text-ink-soft">It starts as a draft that participants cannot see. Next you add the questions.</p>
        <ErrorNote text={err} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-solid" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create and add questions"}</button></div>
      </form>
    </Modal>
  );
}

/** Isi tes: satu bagian per tab, soalnya dalam tabel. */
export function TestQuestions({ v, onChange }: { v: Draft; onChange: (v: Draft) => void }) {
  const locked = v.attempts > 0;
  const [cur, setCur] = useState(() => v.sections.find((s) => s.questionIds.length)?.name ?? (v.kind === "quiz" ? "structure" : v.sections[0].name));
  const [info, setInfo] = useState<Map<string, QRow>>(new Map());
  const [dlg, setDlg] = useState<null | "pick" | "random">(null);
  const [err, setErr] = useState("");
  const s = v.sections.find((x) => x.name === cur)!;
  const ids = s.questionIds;
  const put = (patch: Partial<Sec>) => onChange({ ...v, sections: v.sections.map((x) => (x.name === cur ? { ...x, ...patch } : x)) });

  const missing = ids.filter((id) => !info.has(id)).join(",");
  useEffect(() => {
    if (!missing) return;
    let off = false;
    api(`/api/admin/questions?ids=${missing}`).then((d: { items: QRow[] }) => { if (!off) { setErr(""); setInfo((m) => { const n = new Map(m); d.items.forEach((q) => n.set(q._id, q)); return n; }); } }).catch((e) => { if (!off) setErr(e.message); });
    return () => { off = true; };
  }, [missing]);

  const moveTo = (from: number, to: number) => { const a = [...ids], [x] = a.splice(from, 1); a.splice(Math.max(0, Math.min(ids.length - 1, to)), 0, x); put({ questionIds: a }); };
  const add = (more: string[]) => put({ questionIds: [...ids, ...more.filter((x) => !ids.includes(x))].slice(0, 200) });
  const bad = ids.filter((id) => info.has(id) && info.get(id)!.status !== "published").length;

  return (
    <div className="flex flex-col gap-4">
      {locked && <p className="rounded-lg bg-accent-tint p-3 text-sm text-accent-dark">Taken {v.attempts} times, so the questions and durations are locked to keep earlier scores valid. To change them, make a new test.</p>}
      <div role="tablist" aria-label="Section" className="grid grid-cols-3 gap-2">
        {v.sections.map((x) => (
          <button key={x.name} role="tab" aria-selected={cur === x.name} onClick={() => setCur(x.name)} className={`rounded-xl border px-3 py-2.5 text-left ${cur === x.name ? "border-brand bg-brand-tint" : "border-line bg-white hover:border-brand"}`}>
            <b className="block text-sm text-navy">{SECTION[x.name]}</b><span className="text-xs text-ink-soft">{x.questionIds.length ? `${x.questionIds.length} questions · ${Math.round(x.durationSec / 60)} min` : "Empty, not included"}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-navy">Time for this section<input key={cur} type="number" min={1} max={180} disabled={locked} className="field !h-10 w-20 font-normal" defaultValue={Math.round(s.durationSec / 60)} onChange={(e) => { const n = Number(e.target.value); if (n >= 1) put({ durationSec: Math.min(180, Math.round(n)) * 60 }); }} /><span className="font-normal text-ink-soft">minutes</span></label>
        {!locked && <div className="flex gap-2"><button className="btn-outline" onClick={() => setDlg("random")}>Pick at random</button><button className="btn-solid" onClick={() => setDlg("pick")}>+ Add questions</button></div>}
      </div>
      <ErrorNote text={err} />
      {bad > 0 && !locked && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{bad === 1 ? "1 question is" : `${bad} questions are`} not published anymore. Publish {bad === 1 ? "it" : "them"} in the Question Bank or remove {bad === 1 ? "it" : "them"} here, otherwise this test cannot be saved.</p>}
      <div className="table-wrap">
        <table>
          <thead><tr><th className="w-20">No.</th><th>Question</th><th>Type</th><th>Difficulty</th>{!locked && <th />}</tr></thead>
          <tbody>
            {ids.map((id, i) => {
              const r = info.get(id);
              return (
                <tr key={id}>
                  <td>{locked ? i + 1 : <input key={i} className="field !h-9 w-14 px-2 text-center" inputMode="numeric" aria-label={`Position of question ${i + 1}`} title="Type a new number and press Enter to move it" defaultValue={i + 1} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={(e) => { const n = Number(e.target.value); if (n >= 1 && n !== i + 1) moveTo(i, n - 1); else e.target.value = String(i + 1); }} />}</td>
                  <td className="sm:max-w-md"><p className="line-clamp-2 text-navy">{r ? r.stem : "Loading…"}</p>{r?.groupTitle && <p className="truncate text-xs text-ink-soft">{r.groupTitle}</p>}{r && <p className="text-xs text-ink-soft sm:hidden">{r.type} · {r.difficulty}</p>}{r && r.status !== "published" && <span className="badge-bad">{r.status}</span>}</td>
                  <td className="max-sm:!hidden">{r?.type}</td><td className="capitalize max-sm:!hidden">{r?.difficulty}</td>
                  {!locked && <td><span className="flex gap-3 text-sm font-semibold sm:justify-end"><button className="text-brand disabled:opacity-30" disabled={i === 0} onClick={() => moveTo(i, i - 1)} aria-label={`Move question ${i + 1} up`}>Up</button><button className="text-brand disabled:opacity-30" disabled={i === ids.length - 1} onClick={() => moveTo(i, i + 1)} aria-label={`Move question ${i + 1} down`}>Down</button><button className="text-red-700" onClick={() => put({ questionIds: ids.filter((x) => x !== id) })}>Remove</button></span></td>}
                </tr>
              );
            })}
            {ids.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-ink-soft">No {SECTION[cur]} questions yet. {locked ? "" : "Click “+ Add questions” to choose them from the Question Bank. A section without questions is left out of the test."}</td></tr>}
          </tbody>
        </table>
      </div>
      {dlg === "pick" && <PickDialog section={cur} chosen={ids} onClose={() => setDlg(null)} onAdd={(x) => { add(x); setDlg(null); }} />}
      {dlg === "random" && <RandomDialog section={cur} chosen={ids} onClose={() => setDlg(null)} onAdd={add} />}
    </div>
  );
}

const useTypes = (section: string) => (useApi<{ types: { section: string; name: string; active: boolean }[] }>("/api/admin/question-types").data?.types ?? []).filter((t) => t.section === section && t.active).map((t) => t.name);

/** Pilih soal terbit dari bank dalam tabel. Pilihan tetap tersimpan saat pindah halaman atau mengganti filter. */
function PickDialog({ section, chosen, onClose, onAdd }: { section: string; chosen: string[]; onClose: () => void; onAdd: (ids: string[]) => void }) {
  const [q, setQ] = useState(""); const [find, setFind] = useState("");
  const [f, setF] = useState({ type: "", difficulty: "" });
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<Map<string, QRow>>(new Map());
  const [whole, setWhole] = useState(true);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const types = useTypes(section);
  useEffect(() => { const t = setTimeout(() => { setFind(q); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);
  const sp = new URLSearchParams({ section, status: "published", size: "25", page: String(page) });
  if (find.trim()) sp.set("q", find.trim());
  if (f.type) sp.set("type", f.type);
  if (f.difficulty) sp.set("difficulty", f.difficulty);
  const { data, loading, error } = useApi<{ items: QRow[]; total: number; pages: number }>(`/api/admin/questions?${sp}`);
  const rows = data?.items ?? [], free = rows.filter((r) => !chosen.includes(r._id));
  const toggle = (list: QRow[], on: boolean) => setPicked((m) => { const n = new Map(m); list.forEach((r) => (on ? n.set(r._id, r) : n.delete(r._id))); return n; });
  const allOn = free.length > 0 && free.every((r) => picked.has(r._id));
  const grouped = [...picked.values()].some((r) => r.groupId);

  async function add() {
    setBusy(true); setErr("");
    try {
      const out: string[] = [], seen = new Set<string>();
      for (const r of picked.values()) {
        if (!whole || !r.groupId) { out.push(r._id); continue; }
        if (seen.has(r.groupId)) continue;
        seen.add(r.groupId);
        const d = await api<{ items: QRow[] }>(`/api/admin/questions?groupId=${r.groupId}&section=${section}&status=published&size=200`);
        out.push(...d.items.map((x) => x._id).sort()); // urutan dibuatnya soal
      }
      onAdd([...new Set(out)]);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  return (
    <Modal title={`Add ${SECTION[section]} questions`} onClose={onClose} wide="full">
      <div className="flex flex-col gap-4">
        <div className="grid gap-2 sm:flex">
          <input className="field sm:max-w-xs" autoFocus placeholder="Search question text" aria-label="Search question text" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field sm:w-auto sm:max-w-[240px]" aria-label="Question type" value={f.type} onChange={(e) => { setF({ ...f, type: e.target.value }); setPage(1); }}><option value="">All types</option>{types.map((t) => <option key={t}>{t}</option>)}</select>
          <select className="field sm:w-auto" aria-label="Difficulty" value={f.difficulty} onChange={(e) => { setF({ ...f, difficulty: e.target.value }); setPage(1); }}><option value="">All difficulties</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
        </div>
        <ErrorNote text={err || error} />
        {free.length > 0 && <label className="flex items-center gap-2 text-sm font-semibold text-navy"><input type="checkbox" className="h-5 w-5" checked={allOn} onChange={() => toggle(free, !allOn)} />Select all on this page</label>}
        {loading && !data ? <Loading /> : (
          <div className="table-wrap sm:max-h-[48vh] sm:overflow-y-auto">
            <table>
              <thead className="sm:sticky sm:top-0"><tr><th>Question</th><th>Type</th><th>Difficulty</th></tr></thead>
              <tbody>
                {rows.map((r) => { const inTest = chosen.includes(r._id); return (
                  <tr key={r._id} className={inTest ? "opacity-60" : `cursor-pointer ${picked.has(r._id) ? "!bg-brand-tint/60" : ""}`} onClick={() => !inTest && toggle([r], !picked.has(r._id))}>
                    <td><span className="flex items-start gap-3"><input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0" aria-label={`Select: ${r.stem.slice(0, 60)}`} disabled={inTest} checked={inTest || picked.has(r._id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle([r], !picked.has(r._id))} /><span className="min-w-0"><span className="line-clamp-2 text-navy">{r.stem}</span>{r.groupTitle && <span className="block text-xs text-ink-soft">{r.groupTitle}</span>}<span className="block text-xs text-ink-soft sm:hidden">{r.type} · {r.difficulty}</span>{inTest && <span className="text-xs text-ink-soft">Already in this test</span>}</span></span></td>
                    <td className="max-sm:!hidden">{r.type}</td><td className="capitalize max-sm:!hidden">{r.difficulty}</td>
                  </tr>); })}
                {data && rows.length === 0 && <tr><td colSpan={3} className="p-6 text-center text-ink-soft">No published questions match. Only published questions can be added.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        {data && data.pages > 1 && <Pager compact page={page} pages={data.pages} total={data.total} size={25} onPage={setPage} />}
        {grouped && <label className="flex items-start gap-2 rounded-lg bg-brand-tint p-3 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5" checked={whole} onChange={(e) => setWhole(e.target.checked)} /><span><b className="text-navy">Add every question of the same passage or audio</b><span className="block text-xs text-ink-soft">Keeps a passage and its questions together in the test.</span></span></label>}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button className="btn-outline" onClick={onClose}>Cancel</button><button className="btn-solid" disabled={busy || !picked.size} onClick={add}>{picked.size ? `Add ${picked.size} selected` : "Add selected"}</button></div>
      </div>
    </Modal>
  );
}

function RandomDialog({ section, chosen, onClose, onAdd }: { section: string; chosen: string[]; onClose: () => void; onAdd: (ids: string[]) => void }) {
  const [v, setV] = useState({ count: 10, type: "", difficulty: "" });
  const [msg, setMsg] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const types = useTypes(section);
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(""); setMsg("");
    try {
      const d = await api("/api/admin/questions/pick", { silent: true, json: { section, count: v.count, types: v.type ? [v.type] : undefined, difficulties: v.difficulty ? [v.difficulty] : undefined, excludeIds: chosen } });
      if (d.picked === 0) setMsg(d.available ? `No set fits: the ${d.available} matching questions come in larger passage or audio sets. Ask for more questions.` : "No other published questions match.");
      else { onAdd(d.ids); if (d.short) setMsg(`Added ${d.picked}. No more questions fit (passage and audio sets are kept whole).`); else onClose(); }
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <Modal title={`Pick ${SECTION[section]} questions at random`} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={go}>
        <label className={label}>How many<input type="number" min={1} max={100} required className="field w-28 font-normal" value={v.count || ""} onChange={(e) => setV({ ...v, count: Number(e.target.value) })} /></label>
        <label className={label}>Type<select className="field font-normal" value={v.type} onChange={(e) => setV({ ...v, type: e.target.value })}><option value="">Any type</option>{types.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className={label}>Difficulty<select className="field font-normal" value={v.difficulty} onChange={(e) => setV({ ...v, difficulty: e.target.value })}><option value="">Any difficulty</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
        {msg && <p role="status" className="rounded-lg bg-canvas p-3 text-sm">{msg}</p>}
        <ErrorNote text={err} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" className="btn-outline" onClick={onClose}>Close</button><button className="btn-solid" disabled={busy}>Add to test</button></div>
      </form>
    </Modal>
  );
}

/** Pengaturan tes: identitas, siapa yang bisa membuka, hasil, dan aturan dalam tabel. */
export function TestSettings({ v, kinds, onChange }: { v: Draft; kinds: string[]; onChange: (v: Draft) => void }) {
  const locked = v.attempts > 0;
  const { data: lv } = useApi<{ levels: { id: string; name: string }[] }>("/api/admin/levels");
  const { data: sc } = useApi<{ profiles: { id: string; name: string; verified: boolean; isDefault: boolean; status: string }[] }>("/api/admin/scoring");
  const profiles = sc?.profiles ?? [], def = profiles.find((p) => p.isDefault);
  const set = (p: Partial<Draft>) => onChange({ ...v, ...p });
  // Dua tanda di basis data (active, testMode) ditampilkan sebagai satu pilihan.
  const access = v.testMode ? "testing" : v.active ? "open" : "closed";
  const ACCESS = [["testing", "Testing", "Only admins and QA testers can see and take it."], ["open", "Open to participants", count(v) ? "Participants can take it, following its schedule if it has one." : "Add questions first."], ["closed", "Closed", "Nobody can start it."]] as const;
  const RULES: { on: boolean; set: (x: boolean) => void; name: string; what: string; off?: boolean }[] = [
    { on: v.secureMode, set: (x) => set({ secureMode: x }), name: "Secure mode", what: "No going back to earlier questions. Copy, paste, right-click, and the browser Back button are off." },
    { on: v.screenWatch, set: (x) => set({ screenWatch: x }), name: "Live screen view", what: "Participants on a laptop or PC share their screen; admins see a live thumbnail in Monitoring. Nothing is recorded. Phones are marked “No screen share”." },
    { on: v.shuffleQuestions, set: (x) => set({ shuffleQuestions: x, shuffleWithinParts: x ? false : v.shuffleWithinParts }), name: "Shuffle all questions", what: "A different order for each participant. Passage and audio sets stay together, but parts (Listening A, B, C) get mixed." },
    { on: v.shuffleWithinParts, set: (x) => set({ shuffleWithinParts: x, shuffleQuestions: x ? false : v.shuffleQuestions }), name: "Shuffle inside each part", what: "Keeps the official format: Listening A, B, C and Structure, Written Expression stay in order. Parts are read from the question tags." },
    { on: v.shuffleOptions, set: (x) => set({ shuffleOptions: x }), name: "Shuffle answer options", what: "Good for practice. Leave off for the official format. Cannot be changed after the test has been taken.", off: locked },
  ];
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <section className="card flex flex-col gap-4">
        <h2 className="font-display text-lg font-extrabold text-navy">Basics</h2>
        <label className={label}>Name<input className="field font-normal" maxLength={120} value={v.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>Type<select disabled={locked} className="field font-normal" value={v.kind} onChange={(e) => set({ kind: e.target.value })}>{[...new Set([...kinds, v.kind])].map((k) => <option key={k} value={k}>{KIND[k]}</option>)}</select><span className={help}>{KIND_INFO[v.kind]}</span></label>
          <label className={label}>Level<select disabled={locked || v.kind === "placement"} className="field font-normal" value={v.kind === "placement" ? "" : v.levelId} onChange={(e) => set({ levelId: e.target.value })}><option value="">All levels</option>{lv?.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
        </div>
      </section>
      <section className="card flex flex-col gap-2">
        <h2 className="mb-1 font-display text-lg font-extrabold text-navy">Who can take it</h2>
        {ACCESS.map(([k, n, what]) => (
          <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${access === k ? "border-brand bg-brand-tint" : "border-line"}`}>
            <input type="radio" name="access" className="mt-0.5 h-4 w-4" checked={access === k} disabled={k === "open" && !count(v)} onChange={() => set(k === "open" ? { active: true, testMode: false } : { active: false, testMode: k === "testing" })} /><span><b className="text-navy">{n}</b><span className="block text-xs text-ink-soft">{what}</span></span>
          </label>
        ))}
      </section>
      <section className="xl:col-span-2">
        <h2 className="mb-3 font-display text-lg font-extrabold text-navy">Rules</h2>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Rule</th><th>What it does</th><th className="w-20">On</th></tr></thead>
            <tbody>
              {RULES.map((r) => <tr key={r.name}><td className="font-semibold text-navy sm:whitespace-nowrap">{r.name}</td><td className="text-ink-soft">{r.what}</td><td><input type="checkbox" className="h-5 w-5" aria-label={r.name} disabled={r.off} checked={r.on} onChange={(e) => r.set(e.target.checked)} /></td></tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card grid gap-4 sm:grid-cols-2 xl:col-span-2 xl:grid-cols-3">
        <h2 className="font-display text-lg font-extrabold text-navy sm:col-span-2 xl:col-span-3">Results and attempts</h2>
        <label className={label}>Scoring profile<select className="field font-normal" value={v.scoringProfileId} onChange={(e) => set({ scoringProfileId: e.target.value })}><option value="">Default{def ? ` (${def.name})` : ""}</option>{profiles.filter((p) => (p.status === "active" && !p.isDefault) || p.id === v.scoringProfileId).map((p) => <option key={p.id} value={p.id}>{p.name}{p.verified ? " · verified" : " · provisional"}</option>)}</select><span className={help}>How raw scores become section and total scores.</span></label>
        <label className={label}>Show results after (minutes)<input type="number" min={0} max={1440} className="field font-normal" value={v.resultDelayMin} onChange={(e) => set({ resultDelayMin: Math.max(0, Math.round(Number(e.target.value)) || 0) })} /><span className={help}>Counted from when each participant starts. 0 = right after submitting. Use 120 so early finishers cannot share answers.</span></label>
        {v.kind !== "placement" && <label className={label}>Attempts per participant<input type="number" min={0} max={50} className="field font-normal" value={v.maxAttempts} onChange={(e) => set({ maxAttempts: Math.min(50, Math.max(0, Math.round(Number(e.target.value)) || 0)) })} /><span className={help}>0 = unlimited.</span></label>}
      </section>
    </div>
  );
}
