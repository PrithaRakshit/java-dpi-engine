import mongoose from "mongoose";

const protocolStatSchema = new mongoose.Schema(
  {
    protocol: { type: String, required: true },
    flows: { type: Number, required: true },
    packets: { type: Number, required: true },
    bytes: { type: Number, required: true },
    sharePct: { type: Number, required: true },
  },
  { _id: false }
);

const signatureStatSchema = new mongoose.Schema(
  {
    rule: { type: String, required: true, trim: false },
    count: { type: Number, required: true },
  },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    originalFileName: { type: String, required: true },
    fileSizeBytes: { type: Number, required: true },
    status: {
      type: String,
      enum: ["running", "completed", "failed"],
      default: "running",
    },
    packetsRead: { type: Number, default: 0 },
    activeFlows: { type: Number, default: 0 },
    evictedFlows: { type: Number, default: 0 },
    alertsCount: { type: Number, default: 0 },
    totalBytes: { type: Number, default: 0 },
    elapsedMs: { type: Number, default: 0 },
    packetsPerSec: { type: Number, default: 0 },
    mbPerSec: { type: Number, default: 0 },
    protocolBreakdown: { type: [protocolStatSchema], default: [] },
    signatureCounts: { type: [signatureStatSchema], default: [] },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

export const Scan = mongoose.model("Scan", scanSchema);