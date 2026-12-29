import mongoose, { Schema, InferSchemaType, Model } from "mongoose";

// Cek identitas sebelum tes resmi (buku handoff L-13). Koleksi tersendiri, terpisah dari data belajar.
// Isi foto selalu terenkripsi (lib/crypto) dan dihapus oleh job harian setelah masa simpannya. Jangan find() untuk daftar tanpa .select("-doc.enc -face.enc").
const foto = new Schema({ enc: String, mime: String, at: Date }, { _id: false });
const identitySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    testId: { type: Schema.Types.ObjectId, ref: "Test", required: true },
    attemptId: { type: Schema.Types.ObjectId, ref: "Attempt", default: null }, // terisi saat tes dimulai: cek ini sudah terpakai
    docType: { type: String, enum: ["ktp", "passport"] },
    doc: { type: foto, default: undefined },
    face: { type: foto, default: undefined },
    consentAt: Date,
    doneAt: Date, // kedua foto sudah masuk
    helpAt: Date, // peserta meminta bantuan petugas
    waivedAt: Date, // petugas mengizinkan mulai tanpa foto
    waivedBy: { type: Schema.Types.ObjectId, ref: "User" },
    waivedNote: { type: String, maxlength: 300 },
    purgedAt: Date, // foto sudah dihapus
  },
  { timestamps: true }
);
// Satu cek yang belum terpakai per peserta dan tes.
identitySchema.index({ userId: 1, testId: 1, attemptId: 1 }, { unique: true });
export type IdentityDoc = InferSchemaType<typeof identitySchema> & { _id: mongoose.Types.ObjectId };
export const IdentityCheck: Model<IdentityDoc> = (mongoose.models.IdentityCheck as Model<IdentityDoc>) || mongoose.model<IdentityDoc>("IdentityCheck", identitySchema);
