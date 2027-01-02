import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import { Alert } from "../models/Alert.js";
import { Flow } from "../models/Flow.js";
import { Scan } from "../models/Scan.js";
import { runDpiScan } from "../services/dpiRunner.js";

const router = express.Router();

const maxUploadMb = Number(process.env.MAX_UPLOAD_MB || 25);
const allowedExtensions = new Set([".pcap", ".pcapng", ".cap"]);

const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: maxUploadMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (!allowedExtensions.has(ext)) {
      return cb(new Error("Only .pcap, .pcapng, or .cap files are allowed."));
    }
    cb(null, true);
  },
});

// POST /api/scans/upload — upload a .pcap file, run Java DPI, save to MongoDB
router.post("/upload", upload.single("pcap"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No .pcap file uploaded (field name: pcap)." });
  }

  const uploadedPath = req.file.path;
  let scan = null;

  try {
    scan = await Scan.create({
      originalFileName: req.file.originalname,
      fileSizeBytes: req.file.size,
      status: "running",
    });

    const { summary, flows, alerts } = await runDpiScan(uploadedPath);

    if (flows.length > 0) {
      await Flow.insertMany(
        flows.map((f) => ({ ...f, scanId: scan._id })),
        { ordered: false }
      );
    }

    if (alerts.length > 0) {
      await Alert.insertMany(
        alerts.map((a) => ({ ...a, scanId: scan._id })),
        { ordered: false }
      );
    }

    scan.set({ ...summary, status: "completed", errorMessage: null });
    await scan.save();

    return res.status(201).json({ scan, flows, alerts });
  } catch (err) {
    if (scan) {
      scan.status = "failed";
      scan.errorMessage = err.message;
      await scan.save().catch(() => {});
    }
    return res.status(500).json({
      error: err.message || "Failed to process PCAP file.",
      scanId: scan?._id || null,
    });
  } finally {
    await fs.rm(uploadedPath, { force: true }).catch(() => {});
  }
});

// GET /api/scans — list scan history (newest first)
router.get("/", async (_req, res) => {
  try {
    const scans = await Scan.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ scans });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/scans/:id — get one scan with its flows and alerts
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid scan ID." });
    }

    const scan = await Scan.findById(req.params.id).lean();
    if (!scan) {
      return res.status(404).json({ error: "Scan not found." });
    }

    const [flows, alerts] = await Promise.all([
      Flow.find({ scanId: scan._id }).sort({ bytes: -1 }).lean(),
      Alert.find({ scanId: scan._id }).lean(),
    ]);

    res.json({ scan, flows, alerts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/scans/:id — delete a scan and its associated flows & alerts
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid scan ID." });
    }

    const deleted = await Scan.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Scan not found." });
    }

    await Promise.all([
      Flow.deleteMany({ scanId: deleted._id }),
      Alert.deleteMany({ scanId: deleted._id }),
    ]);

    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;