import mongoose from "mongoose";

const flowSchema = new mongoose.Schema(
  {
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Scan",
      required: true,
      index: true,
    },
    protocol: { type: String, required: true, index: true },
    srcIp: { type: String, required: true },
    srcPort: { type: Number, required: true },
    dstIp: { type: String, required: true },
    dstPort: { type: Number, required: true },
    packets: { type: Number, required: true },
    bytes: { type: Number, required: true },
  },
  { versionKey: false }
);

flowSchema.index({ scanId: 1, protocol: 1 });

export const Flow = mongoose.model("Flow", flowSchema);