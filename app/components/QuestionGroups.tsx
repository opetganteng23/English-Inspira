"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { askConfirm } from "@/components/Feedback";
import { Modal } from "@/components/Modal";
import { Loading, ErrorNote } from "@/components/Charts";
import { CATEGORY } from "@/components/QuestionTypesDialog";
import { api } from "@/lib/client";
import { passageToHtml, passageToText } from "@/lib/passage-text";
import { sanitizeClient } from "@/components/RichViewer";

export type Group = { id: string; section: string; instruction?: string; passageTitle?: string; hasPassage?: boolean; audioId: string | null; audioTitle?: string | null; canEdit?: boolean; canDelete?: boolean; questions: number };
type AudioRow = { id: string; title: string; durationSec: number; inUse: boolean };
export const groupName = (g: Group) => g.passageTitle || g.audioTitle || g.instruction || `Group ${g.id.slice(-6)}`;
export const AUDIO_ACCEPT = ".mp3,.wav,audio/mpeg,audio/wav";
/** Batas yang sama dengan server: MP3 15 MB, WAV 30 MB. */
export const audioTooBig = (f: File) => { const wav = /\.wav$/i.test(f.name), max = wav ? 30 : 15; return f.size > max * 1024 * 1024 ? `Maximum ${max} MB for ${wav ? "WAV" : "MP3"}` : ""; };
const label = "flex flex-col gap-1.5 text-sm font-semibold text-navy";

/** Daftar grup audio/bacaan: cari, ubah, hapus yang tidak dipakai, dan lihat soalnya. */
export function GroupsDialog({ groups, onClose, onEdit, onNew, onShow, onChanged }: { groups: Group[]; onClose: () => void; onEdit: (id: string) => void; onNew: () => void; onShow: (g: Group) => void; onChanged: () => void }) {
  const [q, setQ] = useState("");
  const [section, setSection] = useState("");
  const [err, setErr] = useState("");
  const rows = groups.filter((g) => (!section || g.section === section) && (!q.trim() || [g.passageTitle, g.audioTitle, g.instruction].join(" ").toLowerCase().includes(q.trim().toLowerCase())));
  async function remove(g: Group) {
    if (!(await askConfirm(`Delete "${groupName(g)}"? No question uses it. The audio file itself stays in the Audio Library.`, { title: "Delete group", confirmLabel: "Delete" }))) return;
    try { await api(`/api/admin/groups/${g.id}`, { method: "DELETE" }); setErr(""); onChanged(); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <Modal title="Audio and passages" onClose={onClose} wide>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-soft">One audio or passage can be shared by several questions. Changing it here changes it for all of its questions.</p>
        <div className="flex flex-wrap gap-2">
          <input className="field min-w-0 flex-1" placeholder="Search title or instruction" aria-label="Search groups" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field w-auto" aria-label="Category" value={section} onChange={(e) => setSection(e.target.value)}><option value="">All categories</option>{Object.entries(CATEGORY).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          <button className="btn-solid" onClick={onNew}>+ New</button>
        </div>
        <ErrorNote text={err} />
        <ul className="max-h-[55vh] divide-y divide-line overflow-y-auto rounded-xl border border-line">
          {rows.slice(0, 200).map((g) => (
            <li key={g.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1 basis-52"><b className="block truncate text-navy">{groupName(g)}</b><span className="text-xs text-ink-soft">{CATEGORY[g.section]} · {g.audioId ? "audio" : g.hasPassage ? "passage" : "no audio or passage yet"}</span></span>
              <button className="font-semibold text-brand disabled:text-ink-soft" disabled={!g.questions} onClick={() => onShow(g)}>{g.questions} question{g.questions === 1 ? "" : "s"}</button>
              {g.canEdit !== false ? <button className="font-semibold text-brand" onClick={() => onEdit(g.id)}>Edit</button> : <span className="text-xs text-ink-soft">used in published questions</span>}
              {g.questions === 0 && g.canDelete !== false && <button className="font-semibold text-red-700" onClick={() => remove(g)}>Delete</button>}
            </li>
          ))}
          {rows.length === 0 && <li className="p-4 text-sm text-ink-soft">{groups.length ? "Nothing matches your search." : "No audio or passages yet."}</li>}
          {rows.length > 200 && <li className="p-3 text-xs text-ink-soft">Showing the newest 200 of {rows.length}. Search to find older ones.</li>}
        </ul>
      </div>
    </Modal>
  );
}

/** Buat atau ubah satu grup. Bacaan ditulis sebagai teks biasa, dengan pratinjau. */
export function GroupDialog({ id, section: initial, onClose, onSaved }: { id?: string; section?: string; onClose: () => void; onSaved: (id: string) => void }) {
  const [v, setV] = useState({ section: initial ?? "listening", instruction: "", audioId: "", passageTitle: "", passage: "", assetIds: [] as string[] });
  const [start, setStart] = useState(v);
  const [ready, setReady] = useState(!id);
  const [up, setUp] = useState({ title: "", transcript: "" });
  const [audios, setAudios] = useState<AudioRow[]>([]);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);

  const loadAudio = useCallback(() => api("/api/admin/audio").then((d) => setAudios(d.audio)).catch(() => {}), []);
  useEffect(() => { loadAudio(); }, [loadAudio]);
  useEffect(() => {
    if (!id) return;
    api(`/api/admin/groups/${id}`).then((g) => {
      const x = { section: g.section, instruction: g.instruction ?? "", audioId: g.audioId ?? "", passageTitle: g.passageTitle ?? "", passage: passageToText(g.passageHtml ?? ""), assetIds: g.assetIds ?? [] };
      setV(x); setStart(x); setReady(true);
    }).catch((e) => setErr(e.message));
  }, [id]);

  async function leave() {
    if (JSON.stringify(v) === JSON.stringify(start) || (await askConfirm("Your changes to this audio or passage are not saved yet.", { title: "Leave without saving?", confirmLabel: "Leave without saving", cancelLabel: "Keep editing", danger: true }))) onClose();
  }
  async function upload(file?: File) {
    if (!file) return;
    const big = audioTooBig(file);
    if (big) return setErr(big);
    setErr(""); setMsg("Uploading…"); setBusy(true);
    const fd = new FormData(); fd.append("file", file); if (up.title) fd.append("title", up.title); if (up.transcript) fd.append("transcript", up.transcript);
    try { const d = await api("/api/audio", { method: "POST", body: fd }); setV((x) => ({ ...x, audioId: d.audioId })); setMsg(d.deduped ? "The same file already exists and was reused." : `Uploaded (${d.durationSec} sec).`); loadAudio(); }
    catch (e) { setMsg(""); setErr((e as Error).message); } finally { setBusy(false); }
  }
  const style = (tag: string) => {
    const t = text.current;
    if (!t || t.selectionStart === t.selectionEnd) return;
    const s = v.passage, a = t.selectionStart, b = t.selectionEnd;
    setV({ ...v, passage: `${s.slice(0, a)}<${tag}>${s.slice(a, b)}</${tag}>${s.slice(b)}` });
  };
  async function save() {
    setErr("");
    if (v.section === "listening" ? !v.audioId : !v.passage.trim()) return setErr(v.section === "listening" ? "Choose or upload an audio file." : "Write the passage.");
    setBusy(true);
    try {
      const d = await api(id ? `/api/admin/groups/${id}` : "/api/admin/groups", { method: id ? "PATCH" : "POST", json: { section: v.section, instruction: v.instruction.trim(), audioId: v.audioId || null, passageTitle: v.passageTitle.trim(), passageHtml: passageToHtml(v.passage), assetIds: v.assetIds } });
      onSaved(id ?? d.id);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  const html = passageToHtml(v.passage);

  return (
    <Modal title={id ? "Edit audio / passage" : "New audio / passage"} onClose={leave} wide>
      {!ready ? <>{err ? <ErrorNote text={err} /> : <Loading />}</> : (
        <div className="flex flex-col gap-4">
          {!id && <p className="text-sm text-ink-soft">One audio or passage can be shared by several questions.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className={label}>Category<select className="field" disabled={!!id} value={v.section} onChange={(e) => setV({ ...v, section: e.target.value })}>{Object.entries(CATEGORY).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
            <label className={label}>Instruction (optional)<input className="field font-normal" maxLength={1000} placeholder={v.section === "listening" ? "Listen to the conversation." : "Read the passage."} value={v.instruction} onChange={(e) => setV({ ...v, instruction: e.target.value })} /></label>
          </div>
          {v.section === "listening" ? (
            <div className="flex flex-col gap-3 rounded-xl border border-line p-4">
              <label className={label}>Audio from the library
                <select className="field font-normal" value={v.audioId} onChange={(e) => setV({ ...v, audioId: e.target.value })}>
                  <option value="">Choose audio, or upload below</option>{audios.map((a) => <option key={a.id} value={a.id}>{a.title} ({a.durationSec} sec){a.inUse ? " · in use" : ""}</option>)}
                </select>
              </label>
              {v.audioId && <audio controls controlsList="nodownload" src={`/api/audio/${v.audioId}`} className="w-full" />}
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold text-brand">Upload new audio</summary>
                <div className="mt-3 flex flex-col gap-3">
                  <label className={label}>Title (optional)<input className="field font-normal" value={up.title} onChange={(e) => setUp({ ...up, title: e.target.value })} /></label>
                  <label className={label}>Transcript (staff only; participants see it after the test)<textarea className="field !h-20 py-2 font-normal" value={up.transcript} onChange={(e) => setUp({ ...up, transcript: e.target.value })} /></label>
                  <label className={label}>File: MP3 (max 15 MB) or WAV (max 30 MB), up to 10 minutes<input type="file" accept={AUDIO_ACCEPT} className="max-w-full text-sm font-normal" onChange={(e) => upload(e.target.files?.[0])} /></label>
                </div>
              </details>
              {msg && <p role="status" className="text-sm text-success">{msg}</p>}
            </div>
          ) : (
            <>
              <label className={label}>Passage title<input className="field font-normal" maxLength={200} value={v.passageTitle} onChange={(e) => setV({ ...v, passageTitle: e.target.value })} /></label>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-end justify-between gap-2"><label htmlFor="passage" className="text-sm font-semibold text-navy">Passage</label>
                  <span className="flex gap-1">{[["b", "B", "Bold"], ["i", "I", "Italic"], ["u", "U", "Underline"]].map(([t, l, n]) => <button key={t} type="button" aria-label={n} title={`${n} (select text first)`} className={`h-9 w-9 rounded-lg border border-line-strong text-sm text-navy ${t === "b" ? "font-extrabold" : t === "i" ? "italic" : "underline"}`} onMouseDown={(e) => e.preventDefault()} onClick={() => style(t)}>{l}</button>)}</span></div>
                <textarea id="passage" ref={text} className="field !h-56 py-2 font-normal leading-relaxed" value={v.passage} onChange={(e) => setV({ ...v, passage: e.target.value })} />
                <p className="text-xs text-ink-soft">Write or paste plain text. An empty line starts a new paragraph. HTML with lists or tables also works.</p>
              </div>
              {html && <div><p className="mb-1 text-sm font-semibold text-navy">How participants see it</p><article className="prose-ei max-h-64 overflow-y-auto rounded-xl border border-line bg-canvas p-4">{v.passageTitle && <h3 className="!mt-0">{v.passageTitle}</h3>}<div dangerouslySetInnerHTML={{ __html: sanitizeClient(html) }} /></article></div>}
            </>
          )}
          <ErrorNote text={err} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button className="btn-outline" onClick={leave}>Cancel</button><button className="btn-solid" disabled={busy} onClick={save}>{busy ? "Please wait…" : "Save"}</button></div>
        </div>
      )}
    </Modal>
  );
}
