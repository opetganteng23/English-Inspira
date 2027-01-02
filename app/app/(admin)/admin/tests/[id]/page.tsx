"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { askConfirm, askDanger } from "@/components/Feedback";
import { Loading, ErrorNote } from "@/components/Charts";
import { ScheduleBoard } from "@/components/ScheduleBoard";
import { TestDayBoard } from "@/components/TestDayBoard";
import { ReportJobs } from "@/components/ReportJobs";
import { KIND, LEARNING_KINDS, SECTION, TestQuestions, TestSettings, count, loadDraft, saveDraft, type Draft, type TestMeta } from "@/components/TestBuilder";
import { api } from "@/lib/client";
import { useLeaveGuard } from "@/lib/useLeaveGuard";

// Halaman satu tes: semua urusan tes dalam tab, menggantikan deretan tombol di daftar Tests dan editor di bawah halaman.
const TABS = [["overview", "Overview"], ["questions", "Questions"], ["settings", "Settings"], ["schedule", "Schedule"], ["live", "Live (test day)"], ["results", "Results"]] as const;
type Tab = (typeof TABS)[number][0];

export default function TestPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [v, setV] = useState<Draft | null>(null); // yang sedang diubah; satu untuk tab Questions dan Settings
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState<TestMeta>({});
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<Tab>("overview");

  const load = useCallback(async () => {
    try {
      const d = await loadDraft(params.id);
      setDraft(d.draft); setV(d.draft); setMeta(d.meta); setErr("");
    } catch (e) { setErr((e as Error).message); }
  }, [params.id]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "setup") setTab("questions");
    else if (t && TABS.some(([k]) => k === t)) setTab(t as Tab);
  }, []);
  const go = (t: Tab) => { setTab(t); window.history.replaceState(null, "", `?tab=${t}`); };

  const dirty = JSON.stringify(v) !== JSON.stringify(draft);
  useLeaveGuard(dirty);

  if (err && !draft) return <ErrorNote text={err} />;
  if (!draft || !v) return <Loading />;
  const learning = LEARNING_KINDS.includes(draft.kind);
  const status = meta.archived ? "Archived" : draft.testMode ? (draft.active ? "Open · test mode (admins and QA only)" : "Draft, testing (admins and QA only)") : draft.active ? "Open to participants" : "Closed";
  const questions = count(draft), used = draft.sections.filter((s) => s.questionIds.length);
  const minutes = Math.round(used.reduce((a, s) => a + s.durationSec, 0) / 60);
  const tabs = TABS.filter(([k]) => !(learning && (k === "schedule" || k === "live" || k === "results")));

  async function save(next: Draft) {
    setBusy(true); setErr("");
    try { await saveDraft(next); await load(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  async function openUp() {
    const empty = learning || draft!.kind === "practice" ? [] : draft!.sections.filter((s) => !s.questionIds.length).map((s) => SECTION[s.name]);
    if (await askConfirm(`${questions} questions, ${minutes} minutes.${empty.length ? ` ${empty.join(" and ")} ${empty.length > 1 ? "have" : "has"} no questions and will be left out.` : ""} After the first participant takes it, the questions and durations are locked.`, { title: "Open to participants?", confirmLabel: "Open", danger: false })) save({ ...draft!, active: true, testMode: false });
  }
  const live = draft.active && !draft.testMode;
  const steps: { name: string; what: React.ReactNode; done: boolean; action?: React.ReactNode }[] = [
    { name: "Add questions", done: questions > 0, what: questions ? used.map((s) => `${SECTION[s.name]} ${s.questionIds.length}`).join(", ") : "Choose them from the Question Bank.", action: <button className="btn-outline !min-h-[40px]" onClick={() => go("questions")}>{questions ? "Edit" : "Add questions"}</button> },
    { name: "Check the settings", done: live, what: "Time, rules, scoring, and attempts. The defaults follow the official format.", action: <button className="btn-outline !min-h-[40px]" onClick={() => go("settings")}>Settings</button> },
    { name: "Try it yourself", done: live, what: "See it exactly as participants do. Nothing is saved.", action: questions > 0 && <Link className="btn-outline !min-h-[40px]" href={`/admin/tests/${params.id}/preview`}>Preview</Link> },
    ...(learning ? [{ name: draft.kind === "quiz" ? "Attach it to a unit" : "Attach it to a course", done: !!meta.usedIn, what: meta.usedIn ? `Used in ${meta.usedIn}.` : "Learners open it from there, not from My Tests.", action: <Link className="btn-outline !min-h-[40px]" href="/admin/courses">Courses & Units</Link> }] : []),
    { name: "Open to participants", done: live, what: live ? (learning || !meta.scheduled ? "It is open." : "Only participants with a seat can take it, during their session.") : "Until then only admins and QA testers can see it.", action: !live && questions > 0 && <button className="btn-solid !min-h-[40px]" disabled={busy || dirty} onClick={openUp}>Open to participants</button> },
  ];

  async function archive(on: boolean) {
    if (on && !(await askConfirm(live ? "The test is turned off for participants and moved to Archived. Its results and schedule stay. You can restore it any time." : "The test moves to Archived. You can restore it any time.", { title: "Archive this test?", confirmLabel: "Archive" }))) return;
    try { await api(`/api/admin/tests/${params.id}/archive`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ archived: on }) }); load(); }
    catch (e) { setErr((e as Error).message); }
  }
  async function remove() {
    if ((await askDanger(`Delete "${draft!.name}"?`, { title: "Delete test", confirmLabel: "Delete", typeWord: "DELETE", impact: ["The test, its sessions, and seat assignments are deleted.", "This cannot be undone. Archive it instead if you may need it later."] })) === null) return;
    try { await api(`/api/admin/tests/${params.id}`, { method: "DELETE" }); router.push(learning ? "/admin/tests?group=learning" : "/admin/tests"); }
    catch (e) { setErr((e as Error).message); }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href={learning ? "/admin/tests?group=learning" : "/admin/tests"} className="text-xs font-semibold tracking-wider text-brand">{learning ? "COURSE QUIZZES" : "TESTS"} · {(KIND[draft.kind] ?? draft.kind).toUpperCase()}</Link>
          <h1 className="page-title">{draft.name}</h1>
          <p className="text-sm text-ink-soft"><StatusDot status={status} /> {status} · {questions} questions · {minutes} min · taken {draft.attempts.toLocaleString("en")}×</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn-outline" href={`/admin/tests/${params.id}/preview`}>Preview as participant</Link>
          {meta.archived ? <button className="btn-outline" onClick={() => archive(false)}>Restore</button> : <button className="btn-outline" onClick={() => archive(true)}>Archive</button>}
          {draft.attempts === 0 && <button className="btn-outline !text-red-700" onClick={remove}>Delete</button>}
        </div>
      </div>
      {err && !dirty && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}

      <div role="tablist" aria-label="Test sections" className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)}
            className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-semibold ${tab === k ? "border-brand text-navy" : "border-transparent text-ink-soft hover:text-navy"}`}>{label}</button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="flex flex-col gap-5">
          {meta.archived ? <p className="card text-sm text-ink-soft">Archived. Restore it to use it again.</p> : (
            <ol className="card flex flex-col divide-y divide-line !py-2" aria-label="Steps">
              {steps.map((x, i) => (
                <li key={x.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${x.done ? "bg-success-tint text-success" : "bg-canvas text-ink-soft"}`}>{x.done ? "✓" : i + 1}</span>
                  <span className="min-w-0 flex-1 basis-40"><b className="text-navy">{x.name}</b><span className="block text-ink-soft">{x.what}</span></span>{x.action}
                </li>
              ))}
            </ol>
          )}
          <div className="table-wrap">
            <table>
              <thead><tr><th>Section</th><th>Questions</th><th>Time</th></tr></thead>
              <tbody>
                {used.map((s) => <tr key={s.name}><td className="font-semibold text-navy">{SECTION[s.name] ?? s.name}</td><td>{s.questionIds.length}</td><td>{Math.round(s.durationSec / 60)} min</td></tr>)}
                {!used.length && <tr><td colSpan={3} className="p-6 text-center text-ink-soft">No questions yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <b className="mr-1 text-sm text-navy">Rules on:</b>
            {(() => { const on = ([[draft.secureMode, "Secure mode"], [draft.screenWatch, "Live screen view"], [draft.shuffleQuestions, "Shuffled questions"], [draft.shuffleWithinParts, "Shuffled inside parts"], [draft.shuffleOptions, "Shuffled options"], [draft.resultDelayMin > 0, `Results after ${draft.resultDelayMin} min`], [draft.maxAttempts > 0, `Max ${draft.maxAttempts} attempts`]] as [boolean, string][]).filter(([x]) => x);
              return on.length ? on.map(([, l]) => <span key={l} className="badge-muted">{l}</span>) : <span className="text-ink-soft">none</span>; })()}
          </div>
        </div>
      )}
      {tab === "questions" && <TestQuestions v={v} onChange={setV} />}
      {tab === "settings" && <TestSettings v={v} onChange={setV} kinds={learning ? LEARNING_KINDS : Object.keys(KIND).filter((k) => !LEARNING_KINDS.includes(k))} />}
      {dirty && (
        <div role="region" aria-label="Unsaved changes" className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand bg-white px-4 py-3 shadow-lg">
          <span className="text-sm font-semibold text-navy">{err ? <span className="text-red-700">{err}</span> : "You have unsaved changes"}</span>
          <span className="flex gap-2"><button className="btn-outline" disabled={busy} onClick={() => { setV(draft); setErr(""); }}>Discard</button><button className="btn-solid" disabled={busy || !v.name.trim()} onClick={() => save(v)}>{busy ? "Saving…" : "Save changes"}</button></span>
        </div>
      )}
      {tab === "schedule" && <ScheduleBoard testId={params.id} embedded />}
      {tab === "live" && <TestDayBoard testId={params.id} />}
      {tab === "results" && (
        <div className="flex flex-col gap-5">
        <section className="card flex flex-col gap-3">
          <h2 className="font-display text-lg font-extrabold text-navy">Results</h2>
          <p className="text-sm text-ink-soft">{draft.attempts.toLocaleString("en")} attempts. Downloads cover every session of this test.</p>
          <div className="flex flex-wrap gap-2">
            <a className="btn-solid" href={`/api/admin/tests/${params.id}/export.xlsx`}>Download results (Excel)</a>
            <a className="btn-outline" href={`/api/admin/tests/${params.id}/summary.pptx`}>Executive summary (PowerPoint)</a>
            <Link className="btn-outline" href="/admin/analytics">Open Analytics</Link>
            <Link className="btn-outline" href="/admin/proctoring">Monitoring & proctoring</Link>
          </div>
        </section>
        <ReportJobs testId={params.id} />
        </div>
      )}
    </div>
  );
}

function StatusDot({ status }: { status: string }) {
  const c = status.includes("QA only") ? "bg-accent" : status.startsWith("Open") ? "bg-success" : "bg-line-strong";
  return <span aria-hidden className={`inline-block h-2 w-2 rounded-full align-middle ${c}`} />;
}
