import mongoose, { Schema, Model } from "mongoose";

// Event produk tanpa identitas peserta (buku handoff 7.3). Hanya institusi yang dicatat, bukan orangnya. Terhapus sendiri setelah setahun.
type EventDoc = { name: string; props?: Record<string, unknown>; institutionId?: unknown; at: Date };
const schema = new Schema({ name: { type: String, required: true, index: true }, props: Schema.Types.Mixed, institutionId: { type: Schema.Types.ObjectId, ref: "Institution" }, at: { type: Date, default: Date.now, expires: 365 * 86_400 } });
export const AnalyticsEvent: Model<EventDoc> = (mongoose.models.AnalyticsEvent as Model<EventDoc>) || mongoose.model<EventDoc>("AnalyticsEvent", schema as never);
