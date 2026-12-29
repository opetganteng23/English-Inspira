import mongoose, { Schema, InferSchemaType, Model } from "mongoose";
import { SECTIONS } from "./Question";

// Rencana mingguan enam sesi (buku handoff L-09, A-13). Satu dokumen aktif per peserta, dipakai bersama oleh Latihan, AI Counselor, dan Hasil tes.
const sessionShape = { _id: false, day: { type: Number, required: true }, section: { type: String, enum: SECTIONS, required: true }, topic: { type: String, required: true }, minutes: { type: Number, default: 5 }, doneAt: Date };
const planSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    active: { type: Boolean, default: true },
    minutesPerDay: { type: Number, enum: [15, 30, 45], default: 15 },
    sessions: [sessionShape],
    basedOnAttemptId: { type: Schema.Types.ObjectId, ref: "Attempt" },
    remindMonday: { type: Boolean, default: true },
    remindedAt: Date,
    // Usulan perubahan dari AI Counselor: baru berlaku setelah disetujui peserta. `previous` disimpan supaya bisa dibatalkan.
    proposal: { type: new Schema({ minutesPerDay: Number, sessions: [sessionShape], reason: String, at: Date }, { _id: false }), default: undefined },
    previous: { type: new Schema({ minutesPerDay: Number, sessions: [sessionShape], at: Date }, { _id: false }), default: undefined },
  },
  { timestamps: true }
);
planSchema.index({ userId: 1, active: 1 });

// Sesi latihan. Hanya satu sesi yang tersimpan (status active); sesi baru menggantikannya.
const practiceSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: ["plan", "topic", "sample", "retry"], required: true },
    planDay: Number, // sesi rencana ke berapa (0-5)
    section: { type: String, enum: SECTIONS },
    topic: String,
    title: String,
    // ref: "q:<id soal bank>" atau "c:<id soal contoh>"
    items: [{ _id: false, ref: { type: String, required: true }, choice: Number, correct: Boolean, at: Date }],
    status: { type: String, enum: ["active", "done", "replaced"], default: "active" },
    finishedAt: Date,
  },
  { timestamps: true }
);
practiceSchema.index({ userId: 1, status: 1 });

// Soal keliru yang disimpan untuk diulang; hilang setelah dijawab benar.
const retrySchema = new Schema(
  { userId: { type: Schema.Types.ObjectId, ref: "User", required: true }, ref: { type: String, required: true }, section: String, topic: String, label: String },
  { timestamps: true }
);
retrySchema.index({ userId: 1, ref: 1 }, { unique: true });

export type PracticePlanDoc = InferSchemaType<typeof planSchema> & { _id: mongoose.Types.ObjectId };
export type PracticeSessionDoc = InferSchemaType<typeof practiceSchema> & { _id: mongoose.Types.ObjectId };
export type PracticeRetryDoc = InferSchemaType<typeof retrySchema> & { _id: mongoose.Types.ObjectId };
export const PracticePlan: Model<PracticePlanDoc> = (mongoose.models.PracticePlan as Model<PracticePlanDoc>) || mongoose.model<PracticePlanDoc>("PracticePlan", planSchema);
export const PracticeSession: Model<PracticeSessionDoc> = (mongoose.models.PracticeSession as Model<PracticeSessionDoc>) || mongoose.model<PracticeSessionDoc>("PracticeSession", practiceSchema);
export const PracticeRetry: Model<PracticeRetryDoc> = (mongoose.models.PracticeRetry as Model<PracticeRetryDoc>) || mongoose.model<PracticeRetryDoc>("PracticeRetry", retrySchema);
