"use client";

import { useCallback, useEffect, useState } from "react";
import { askConfirm, toast } from "@/components/Feedback";
import { Modal } from "@/components/Modal";
import { QuestionHistoryDialog } from "@/components/QuestionHistoryDialog";
import { QuestionPreviewDialog } from "@/components/QuestionPreviewDialog";
import { CATEGORY, type QType } from "@/components/QuestionTypesDialog";
import { AUDIO_ACCEPT, audioTooBig, groupName, type Group } from "@/components/QuestionGroups";
import { uploadImage } from "@/lib/compress-image";
import { api } from "@/lib/client";

type AudioRow = { id: string; title: string; durationSec: number; inUse: boolean };
export type Form = {
  id?: string; section: string; type: string; groupId: string; stem: string; options: string[]; answerKey: number;
  explanation: string; hint: string; tags: { skill: string; topic: string }[]; difficulty: string; status: string; assetIds: string[]; source: string;
  usedIn?: { id: string; name: string; active: boolean }[];
};
/** Soal baru belum punya kunci (-1): penulis harus memilihnya sendiri, tidak diam-diam "A". */
export const emptyQuestion = (section = "structure"): Form => ({ section, type: "", groupId: "", stem: "", options: ["", "", "", ""], answerKey: -1, explanation: "", hint: "", tags: [{ skill: section, topic: "" }], difficulty: "medium", status: "draft", assetIds: [], source: "" });
export async function loadQuestion(id: string): Promise<Form> {
  const q = await api(`/api/admin/questions/${id}`);
  return { id, section: q.section, type: q.type, groupId: q.groupId ?? "", stem: q.stem, options: q.options, answerKey: q.answerKey, explanation: q.explanation ?? "", hint: q.hint ?? "", tags: (q.tags ?? []).map((t: { skill: string; topic: string }) => ({ skill: t.skill, topic: t.topic })), difficulty: q.difficulty, status: q.status, source: q.source ?? "", assetIds: q.assetIds ?? [], usedIn: q.usedIn ?? [] };
}

const SKILLS = ["listening", "structure", "reading"];
const Label = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="flex flex-col gap-1.5 text-sm font-semibold text-navy">{t}{children}</label>;

export function QuestionEditor({ form, types, groups, canPublish, canGroup, onTypesChanged, onClose, onSaved, onNewGroup, onGroupAdded }: {
  form: Form; types: QType[]; groups: Group[]; canPublish: boolean; canGroup: boolean; onTypesChanged: () => void; onClose: () => void;
  /** again: form tetap terbuka untuk soal berikutnya. */
  onSaved: (again?: boolean) => void; onNewGroup: (section: string, pick: (id: string) => void) => void; onGroupAdded: () => void;
}) {
  const [v, setV] = useState(form);
  const [start, setStart] = useState(form); // pembanding "belum disimpan"
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const [sub, setSub] = useState<null | "preview" | "history">(null);
  const set = <K extends keyof Form>(k: K, val: Form[K]) => setV((x) => ({ ...x, [k]: val }));
  useEffect(() => { setErr(""); }, [v]); // pesan lama hilang begitu isian diperbaiki
  const dirty = JSON.stringify(v) !== JSON.stringify(start);
  const list = groups.filter((g) => g.section === v.section);

  async function leave() {
    if (!dirty || (await askConfirm("Your changes to this question are not saved yet.", { title: "Leave without saving?", confirmLabel: "Leave without saving", cancelLabel: "Keep editing", danger: true }))) onClose();
  }
  async function save(again = false) {
    setErr("");
    if (!v.type) return setErr("Choose a question type.");
    if (!v.stem.trim()) return setErr("Write the question text.");
    if (v.answerKey < 0 || v.answerKey >= v.options.length) return setErr("Mark the correct answer: select the circle next to it.");
    const scored = (q: Form) => JSON.stringify([q.stem, q.options, q.answerKey]);
    if (v.usedIn?.length && (scored(v) !== scored(form) || (form.status === "published" && v.status !== "published"))) {
      const names = v.usedIn.slice(0, 3).map((t) => `"${t.name}"`).join(", ") + (v.usedIn.length > 3 ? ` and ${v.usedIn.length - 3} more` : "");
      const what = form.status === "published" && v.status !== "published" ? "It stays in those tests, but they cannot be edited until it is published again or removed from them." : "The change applies to everyone who takes those tests from now on. Saved results are not recalculated.";
      if (!(await askConfirm(`This question is used in ${names}. ${what}`, { title: "Change a question that is in use?", confirmLabel: "Save anyway" }))) return;
    }
    setBusy(true);
    try {
      await api(v.id ? `/api/admin/questions/${v.id}` : "/api/admin/questions", { method: v.id ? "PATCH" : "POST", json: {
        section: v.section, type: v.type, groupId: v.groupId || null, stem: v.stem, options: v.options, answerKey: v.answerKey, explanation: v.explanation.trim(), hint: v.hint.trim(),
        tags: v.tags.filter((t) => t.skill.trim() && t.topic.trim()), difficulty: v.difficulty, status: v.status, assetIds: v.assetIds, source: v.source.trim(),
      } });
      if (again) {
        // Soal berikutnya biasanya sejenis: kategori, jenis, grup, tag, kesulitan, status, dan sumber dipertahankan.
        const next: Form = { ...v, stem: "", options: v.options.map(() => ""), answerKey: -1, explanation: "", hint: "", assetIds: [] };
        setV(next); setStart(next); setBusy(false); setRound((r) => r + 1);
      }
      onSaved(again);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  async function attach(file?: File) {
    if (!file) return;
    try { const a = await uploadImage(file); setV((x) => ({ ...x, assetIds: [...x.assetIds, a.id] })); } catch (e) { setErr((e as Error).message); }
  }

  return (
    <Modal title={v.id ? "Edit question" : "New question"} onClose={leave} wide="full">
      <div className="flex flex-col gap-4">
        {!!v.usedIn?.length && <p className="rounded-lg bg-accent-tint p-3 text-sm text-accent-dark">Used in {v.usedIn.map((t) => t.name).join(", ")}.</p>}
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-4 rounded-2xl bg-canvas p-4 lg:order-2">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Label t="Category"><select className="field" value={v.section} onChange={(e) => { const s = e.target.value; setV((x) => ({ ...x, section: s, groupId: "", type: "", tags: x.tags.map((t) => (t.topic.trim() ? t : { ...t, skill: s })) })); }}>{Object.entries(CATEGORY).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Label>
          <TypePicker section={v.section} value={v.type} types={types} onChange={(t) => set("type", t)} onCreated={onTypesChanged} />
        </div>
        {canGroup ? (
          <div className="flex flex-col gap-1.5 text-sm font-semibold text-navy">
            <span id="grup">Group (audio / passage)</span>
            <div className="flex gap-2">
              <select aria-labelledby="grup" className="field min-w-0 font-normal" value={v.groupId} onChange={(e) => set("groupId", e.target.value)}>
                <option value="">No group</option>
                {list.map((g) => <option key={g.id} value={g.id}>{groupName(g)}{g.audioId ? " 🔊" : ""} ({g.questions} question{g.questions === 1 ? "" : "s"})</option>)}
              </select>
              <button type="button" onClick={() => onNewGroup(v.section, (id) => set("groupId", id))} className="btn-outline shrink-0">+ New</button>
            </div>
          </div>
        ) : v.section !== "structure" && <p className="rounded-lg bg-canvas p-3 text-sm text-ink-soft">{v.groupId ? "This question is linked to an audio or passage." : "No audio or passage linked yet."} Only an admin can link one. Save the question, then ask an admin.</p>}
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-navy">Tag skill + topic {v.status === "published" && <span className="font-normal text-red-700">(at least one required for published)</span>}</legend>
          <datalist id="skills">{SKILLS.map((k) => <option key={k} value={k} />)}</datalist>
          {v.tags.map((t, i) => (
            <div key={i} className="grid grid-cols-[1fr_1.4fr_auto] items-center gap-2">
              <input aria-label="Skill" list="skills" className="field min-w-0 font-normal" placeholder="skill" value={t.skill} onChange={(e) => set("tags", v.tags.map((x, j) => (j === i ? { ...x, skill: e.target.value } : x)))} />
              <input aria-label="Topic" className="field min-w-0 font-normal" placeholder="topic, e.g. subject-verb agreement" value={t.topic} onChange={(e) => set("tags", v.tags.map((x, j) => (j === i ? { ...x, topic: e.target.value } : x)))} />
              <button type="button" aria-label="Remove tag" className="px-2 text-red-700" onClick={() => set("tags", v.tags.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          {v.tags.length < 10 && <button type="button" className="self-start text-sm font-semibold text-brand" onClick={() => set("tags", [...v.tags, { skill: v.section, topic: "" }])}>+ Add tag</button>}
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <Label t="Difficulty"><select className="field" value={v.difficulty} onChange={(e) => set("difficulty", e.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></Label>
          <Label t="Status"><select className="field" value={v.status} onChange={(e) => set("status", e.target.value)}><option value="draft">Draft</option><option value="review">{canPublish ? "Review" : "Review (send for approval)"}</option>{canPublish && <><option value="published">Published</option><option value="archived">Archived</option></>}</select></Label>
        </div>
        <Label t="Source / usage rights (optional)"><input className="field font-normal" maxLength={200} placeholder="e.g. written in-house, adapted from ..." value={v.source} onChange={(e) => set("source", e.target.value)} /></Label>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
        <Label t="Question text"><textarea key={round} autoFocus={round > 0} className="field !h-28 py-2 font-normal" value={v.stem} onChange={(e) => set("stem", e.target.value)} /></Label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-navy">Answer options <span className={v.answerKey < 0 ? "text-accent-dark" : "font-normal text-ink-soft"}>{v.answerKey < 0 ? "(select the circle next to the correct one)" : `(correct answer: ${"ABCDEF"[v.answerKey]})`}</span></legend>
          {v.options.map((o, i) => (
            <div key={i} className={`flex items-center gap-2 rounded-lg pl-2 ${v.answerKey === i ? "bg-success-tint" : ""}`}>
              <input type="radio" name="key" className="h-5 w-5 shrink-0" aria-label={`Correct answer ${"ABCDEF"[i]}`} checked={v.answerKey === i} onChange={() => set("answerKey", i)} />
              <span className="w-5 text-sm font-semibold">{"ABCDEF"[i]}</span>
              <input className="field min-w-0" aria-label={`Option ${"ABCDEF"[i]}`} value={o} onChange={(e) => set("options", v.options.map((x, j) => (j === i ? e.target.value : x)))} />
              {v.options.length > 2 && <button type="button" aria-label={`Remove option ${"ABCDEF"[i]}`} className="h-10 w-8 shrink-0 text-red-700" onClick={() => setV((x) => ({ ...x, options: x.options.filter((_, j) => j !== i), answerKey: x.answerKey === i ? -1 : x.answerKey > i ? x.answerKey - 1 : x.answerKey }))}>×</button>}
            </div>
          ))}
          {v.options.length < 6 && <button type="button" className="self-start text-sm font-semibold text-brand" onClick={() => set("options", [...v.options, ""])}>+ Add option</button>}
        </fieldset>
        {v.section === "listening" && canGroup && <AudioPicker groups={list} groupId={v.groupId} onGroup={(id, added) => { set("groupId", id); if (added) onGroupAdded(); }} />}
        <Label t="Explanation"><textarea className="field !h-20 py-2 font-normal" value={v.explanation} onChange={(e) => set("explanation", e.target.value)} /></Label>
        <Label t="Practice hint (optional, Indonesian, shown only in Latihan before answering)"><input className="field font-normal" maxLength={300} placeholder="e.g. Cari subjek dan kata kerja utamanya dulu." value={v.hint} onChange={(e) => set("hint", e.target.value)} /></Label>
        <div>
          <p className="mb-1 text-sm font-semibold text-navy">Images (auto-compressed to 300 KB or less)</p>
          <div className="flex flex-wrap items-center gap-3">
            {v.assetIds.map((id) => (
              <span key={id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/assets/${id}`} alt="Question attachment" className="h-16 rounded-lg border border-line" />
                <button type="button" aria-label="Remove image" onClick={() => set("assetIds", v.assetIds.filter((x) => x !== id))} className="absolute -right-2 -top-2 h-5 w-5 rounded-full bg-red-600 text-xs text-white">×</button>
              </span>
            ))}
            {v.assetIds.length < 5 && <input type="file" aria-label="Add image" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => { attach(e.target.files?.[0]); e.target.value = ""; }} className="max-w-full text-sm" />}
          </div>
        </div>
        </div>
        </div>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <div className="sticky bottom-0 z-10 -mx-4 -mb-4 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:-mb-6 sm:rounded-b-2xl sm:px-6">
          <span className="mr-auto flex gap-2"><button type="button" onClick={() => setSub("preview")} className="btn-outline">Preview</button>
            {v.id && <button type="button" onClick={() => setSub("history")} className="btn-outline">History</button>}</span>
          <button type="button" onClick={leave} className="btn-outline">Cancel</button>
          {!v.id && <button type="button" disabled={busy} onClick={() => save(true)} className="btn-outline">Save and add another</button>}
          <button type="button" disabled={busy} onClick={() => save()} className="btn-solid">{busy ? "Saving…" : "Save"}</button>
        </div>
      </div>
      {sub === "preview" && <QuestionPreviewDialog q={v} onClose={() => setSub(null)} />}
      {sub === "history" && v.id && <QuestionHistoryDialog questionId={v.id} canRestore={canPublish || ["draft", "review"].includes(v.status)} onClose={() => setSub(null)} onRestored={() => { setSub(null); toast("Version restored"); onSaved(); }} />}
    </Modal>
  );
}

/** T-AUD: audio langsung di soal Listening. Memilih/mengunggah audio otomatis memakai grup yang sudah ada untuk audio itu, atau membuatnya. */
function AudioPicker({ groups, groupId, onGroup }: { groups: Group[]; groupId: string; onGroup: (id: string, created?: boolean) => void }) {
  const [audios, setAudios] = useState<AudioRow[]>([]);
  const [title, setTitle] = useState("");
  const [transcript, setTranscript] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const current = groups.find((g) => g.id === groupId);
  const audioId = current?.audioId ?? "";

  const loadAudio = useCallback(() => api("/api/admin/audio").then((d) => setAudios(d.audio)).catch(() => {}), []);
  useEffect(() => { loadAudio(); }, [loadAudio]);

  async function pickAudio(id: string) {
    setErr("");
    if (!id) return onGroup("");
    const existing = groups.find((g) => g.audioId === id);
    if (existing) return onGroup(existing.id);
    try {
      const g = await api("/api/admin/groups", { json: { section: "listening", audioId: id } });
      onGroup(g.id, true);
    } catch (e) { setErr((e as Error).message); }
  }
  async function upload(file?: File) {
    if (!file) return;
    setErr(""); setMsg("Uploading…");
    const big = audioTooBig(file);
    if (big) { setMsg(""); return setErr(big); }
    const fd = new FormData(); fd.append("file", file); if (title) fd.append("title", title); if (transcript) fd.append("transcript", transcript);
    try { const d = await api("/api/audio", { method: "POST", body: fd }); setMsg(d.deduped ? "The same file already exists and was reused." : `Uploaded (${d.durationSec} sec).`); await loadAudio(); await pickAudio(d.audioId); }
    catch (e) { setMsg(""); setErr((e as Error).message); }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line p-4">
      <p className="text-sm font-semibold text-navy">Listening audio for this question</p>
      <select aria-label="Saved audio" className="field font-normal" value={audioId} onChange={(e) => pickAudio(e.target.value)}>
        <option value="">Choose saved audio</option>{audios.map((a) => <option key={a.id} value={a.id}>{a.title} ({a.durationSec} sec){a.inUse ? " · in use" : ""}</option>)}
      </select>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-brand">Upload new audio</summary>
        <div className="mt-2 flex flex-col gap-2">
          <input aria-label="Audio title" className="field font-normal" placeholder="Audio title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <textarea aria-label="Transcript" className="field h-16 py-2 font-normal" placeholder="Transcript (admin only; shown to participants after the test)" value={transcript} onChange={(e) => setTranscript(e.target.value)} />
          <input type="file" aria-label="Audio file" accept={AUDIO_ACCEPT} className="text-sm" onChange={(e) => upload(e.target.files?.[0])} />
          <p className="text-xs text-ink-soft">MP3 (max 15 MB) or WAV (max 30 MB), up to 10 minutes.</p>
        </div>
      </details>
      {msg && <p className="text-sm text-success">{msg}</p>}
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      {audioId && <audio controls controlsList="nodownload" src={`/api/audio/${audioId}`} className="w-full" />}
      {current && <p className="text-xs text-ink-soft">This question is part of that audio group{current.questions ? `, together with ${current.questions} other questions` : ""}. Several questions can share one audio.</p>}
    </div>
  );
}

/** Jenis soal dipilih dari daftar kategori; "+ New type" membuat jenis baru tanpa meninggalkan form. */
function TypePicker({ section, value, types, onChange, onCreated }: { section: string; value: string; types: QType[]; onChange: (t: string) => void; onCreated: () => void }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const list = types.filter((t) => t.section === section && (t.active || t.name.toLowerCase() === value.toLowerCase()));
  const known = list.some((t) => t.name.toLowerCase() === value.toLowerCase());
  async function create() {
    setErr("");
    try { await api("/api/admin/question-types", { json: { section, name } }); onChange(name.trim()); setAdding(false); setName(""); onCreated(); }
    catch (e) { setErr((e as Error).message); }
  }
  return (
    <Label t="Question type">
      {adding ? (
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <input className="field font-normal" autoFocus placeholder="New type name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            <button type="button" className="btn-solid shrink-0" disabled={!name.trim()} onClick={create}>Add</button>
            <button type="button" className="btn-outline shrink-0" onClick={() => { setAdding(false); setErr(""); }}>Cancel</button>
          </div>
          {err && <span role="alert" className="text-xs font-normal text-red-700">{err}</span>}
        </div>
      ) : (
        <select className="field font-normal" value={known ? list.find((t) => t.name.toLowerCase() === value.toLowerCase())!.name : value} onChange={(e) => (e.target.value === "__new" ? setAdding(true) : onChange(e.target.value))}>
          <option value="">Choose a type</option>
          {!known && value && <option value={value}>{value} (not in the list yet)</option>}
          {list.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}
          <option value="__new">+ New type…</option>
        </select>
      )}
    </Label>
  );
}
