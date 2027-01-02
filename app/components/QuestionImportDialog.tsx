"use client";

import { useState } from "react";
import { Modal } from "@/components/Modal";

type Result = { dry: boolean; created: number; failed: { row: number; reason: string }[] };

/** Impor soal: berkas selalu diperiksa dulu, lalu hanya baris yang valid disimpan. */
export function QuestionImportDialog({ onClose }: { onClose: (imported: boolean) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const done = !!res && !res.dry;
  async function run(f: File, dry: boolean) {
    setBusy(true); setErr("");
    try {
      const fd = new FormData(); fd.append("file", f);
      const r = await fetch(`/api/admin/questions/import${dry ? "?dry=1" : ""}`, { method: "POST", body: fd });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Import failed");
      setRes(d);
    } catch (e) { setRes(null); setErr((e as Error).message); } finally { setBusy(false); }
  }
  const s = (n: number) => `${n} question${n === 1 ? "" : "s"}`;
  return (
    <Modal title="Import questions" onClose={() => onClose(done)} wide>
      <div className="flex flex-col gap-4 text-sm">
        <ol className="list-decimal space-y-1 pl-5 text-ink-soft">
          <li>Fill in a template: <a className="font-semibold text-brand" href="/api/admin/questions/import">Excel/CSV template</a> or <a className="font-semibold text-brand" href="/api/admin/questions/import?format=word">Word format example</a>.</li>
          <li>Choose the file here. It is checked first, and nothing is saved yet.</li>
          <li>Import the valid questions. Rows with problems are listed so you can fix them.</li>
        </ol>
        <details className="rounded-xl bg-canvas p-3">
          <summary className="cursor-pointer font-semibold text-navy">Columns and rules</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
            <li><b>Excel/CSV:</b> section, type, stem, A to F (options), answer (A to F), explanation, difficulty (easy/medium/hard), tags (<code>skill:topic; skill:topic</code>), status, audio, instruction. Maximum 500 rows.</li>
            <li>Questions with status <b>published</b> need at least one tag.</li>
            <li><b>Listening:</b> put the exact title of an audio from the Audio Library in the audio column. Rows with the same title share one group.</li>
            <li><b>Reading:</b> after importing, select the questions in the list and choose “Link to audio / passage”.</li>
            <li><b>Word (.docx):</b> number each question (<code>1. ...</code>), list options as <code>A. B. C. D.</code>, then <code>Answer: B</code> and optional <code>Explanation:</code>. Lines such as <code>Section:</code>, <code>Type:</code>, <code>Difficulty:</code>, <code>Tags:</code>, <code>Status:</code> apply to the questions below them.</li>
          </ul>
        </details>
        <input type="file" aria-label="Question file" accept=".csv,.xlsx,.docx" className="field py-2" disabled={busy || done} onClick={(e) => { e.currentTarget.value = ""; }} onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setRes(null); if (f) run(f, true); }} />
        {busy && <p role="status" className="text-ink-soft">{res ? "Importing…" : "Checking…"}</p>}
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-700">{err}</p>}
        {res && (
          <div role="status" className="rounded-xl bg-canvas p-3">
            <p><b>{s(res.created)}</b> {res.dry ? "ready to import" : "imported"}{res.failed.length > 0 && <> · <b className="text-red-700">{res.failed.length} row{res.failed.length === 1 ? "" : "s"} {res.dry ? "with problems (will be skipped)" : "skipped"}</b></>}</p>
            {res.failed.length > 0 && <ul className="mt-2 max-h-48 list-disc overflow-y-auto pl-5 text-red-700">{res.failed.map((f, i) => <li key={i}>Row {f.row}: {f.reason}</li>)}</ul>}
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className={done ? "btn-solid" : "btn-outline"} onClick={() => onClose(done)}>{done ? "Done" : "Cancel"}</button>
          {!done && <button className="btn-solid" disabled={busy || !file || !res?.created} onClick={() => file && run(file, false)}>{res?.created ? `Import ${s(res.created)}` : "Import"}</button>}
        </div>
      </div>
    </Modal>
  );
}
