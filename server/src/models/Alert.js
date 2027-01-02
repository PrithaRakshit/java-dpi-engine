import mongoose from "mongoose";

const alertSchema = new mongoose.Schema(
  {
    scanId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Scan",
      required: true,
      index: true,
    },
    rule: { type: String, required: true, trim: false, index: true },
    protocol: { type: String, default: "UNKNOWN" },
    srcIp: { type: String, default: "" },
    srcPort: { type: Number, default: 0 },
    dstIp: { type: String, default: "" },
    dstPort: { type: Number, default: 0 },
    packetNumber: { type: Number, default: 0 },
    snippet: { type: String, default: "" },
  },
  { versionKey: false }
);

alertSchema.index({ scanId: 1, rule: 1 });

export const Alert = mongoose.model("Alert", alertSchema);