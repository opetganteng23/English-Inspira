import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

// Permintaan tes resmi (buku handoff L-12, Tabel 3.3). Status yang DISIMPAN; "locked", "ready", "day", dan "missed" diturunkan di lib/official.
export const OFFICIAL_STORED = ["asked", "booked", "sent", "result", "cancelled"] as const;
export const WHEN = ["weekday", "weekend", "any"] as const;

const officialSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    institutionId: { type: Schema.Types.ObjectId, ref: "Institution", index: true },
    status: { type: String, enum: OFFICIAL_STORED, default: "asked", index: true },
    retake: { type: Boolean, default: false }, // tes ulang setelah skor resmi sebelumnya
    fullName: { type: String, required: true }, // dikonfirmasi peserta, dicetak di sertifikat
    nameConfirmedAt: { type: Date, required: true },
    when: { type: String, enum: WHEN, default: "any" },
    reason: { type: String, maxlength: 500 }, // alasan jadwal terlewat atau ganti jadwal (opsional)
    simScore: Number, // skor simulasi saat meminta
    target: Number,
    // Jadwal dari penyelenggara. testId diisi bila tes dikerjakan di aplikasi; place diisi bila dikerjakan di lokasi.
    opensAt: Date,
    closesAt: Date,
    place: { type: String, maxlength: 200 },
    testId: { type: Schema.Types.ObjectId, ref: "Test" },
    attemptId: { type: Schema.Types.ObjectId, ref: "Attempt" },
    sentAt: Date,
    // Permintaan ganti jadwal: jadwal lama tetap berlaku sampai jadwal baru diterbitkan.
    change: { type: new Schema({ when: { type: String, enum: WHEN }, reason: String, at: Date }, { _id: false }), default: undefined },
    score: { listening: Number, structure: Number, reading: Number, total: Number },
    scoredAt: Date,
    certificateId: { type: Schema.Types.ObjectId, ref: "Certificate" },
    history: [{ _id: false, at: Date, from: String, to: String, by: { type: Schema.Types.ObjectId, ref: "User" }, note: String }],
  },
  { timestamps: true }
);
officialSchema.index({ userId: 1, createdAt: -1 });
export type OfficialDoc = InferSchemaType<typeof officialSchema> & { _id: mongoose.Types.ObjectId };
export const OfficialRequest: Model<OfficialDoc> = (mongoose.models.OfficialRequest as Model<OfficialDoc>) || mongoose.model<OfficialDoc>("OfficialRequest", officialSchema);
