import type { Types } from "mongoose";
import { HttpError } from "./rbac";
import { Test } from "@/models/Test";
import { Audio } from "@/models/Audio";
import { QuestionGroup } from "@/models/Question";

const WRITABLE = ["draft", "review"];

/** Aturan penulis soal (content_editor): hanya draft dan review. Dipakai saat menyimpan dan saat memulihkan versi lama. */
export function assertEditorMay(role: string, from: string, to: string) {
  if (role !== "content_editor") return;
  if (!WRITABLE.includes(from)) throw new HttpError(403, "This question is already published or archived. Ask an academic admin to change it.");
  if (!WRITABLE.includes(to)) throw new HttpError(403, "Editors can save drafts and send questions for review. An academic admin publishes them.");
}

/** Tes dan kuis yang memakai soal ini. */
export async function testsUsing(id: Types.ObjectId) {
  const list = await Test.find({ "sections.questionIds": id }).select("name active archived").limit(20).lean();
  return list.map((t) => ({ id: String(t._id), name: t.name, active: !!t.active && !t.archived }));
}

/** Nama bacaan/audio per grup, untuk daftar soal. */
export async function groupTitles(ids: (Types.ObjectId | null | undefined)[]) {
  const list = ids.filter((x): x is Types.ObjectId => !!x);
  if (!list.length) return new Map<string, string>();
  const groups = await QuestionGroup.find({ _id: { $in: list } }).select("passageTitle instruction audioId").lean();
  const audios = new Map((await Audio.find({ _id: { $in: groups.map((g) => g.audioId).filter((x): x is NonNullable<typeof x> => !!x) } }).select("title").lean()).map((a) => [String(a._id), a.title]));
  return new Map(groups.map((g) => [String(g._id), `${g.audioId ? "Audio" : "Passage"}: ${g.passageTitle || audios.get(String(g.audioId)) || g.instruction || "untitled"}`]));
}
