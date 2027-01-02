import express from "express";

const router = express.Router();

const REPLAY_WINDOW_MS = 60_000;
const MAX_TTL = 10;
const MAX_PAYLOAD_BYTES = 4096;
const REPLAY_FLOOD_BLOCK_THRESHOLD = 5;
const MAX_RECENT_EVENTS = 50;

// In-memory sliding tracker: packetHash -> { count, firstSeenAt, lastSeenAt, sourceDevices }
const seenPackets = new Map();

// In-memory ring of recent inspection events (newest first, capped at 50)
const recentEvents = [];
let totalInspected = 0;
let totalBlocked = 0;

function pruneExpiredEntries(now) {
  for (const [hash, entry] of seenPackets.entries()) {
    if (now - entry.firstSeenAt > REPLAY_WINDOW_MS) {
      seenPackets.delete(hash);
    }
  }
}

// POST /api/mesh/inspect — pre-decryption DPI check for offline UPI mesh packets
router.post("/inspect", (req, res) => {
  const now = Date.now();
  pruneExpiredEntries(now);

  const { packetHash, sourceDevice, ttl, payloadBytes } = req.body ?? {};
  const normalizedHash = typeof packetHash === "string" ? packetHash.trim() : "";
  const alerts = [];

  if (!normalizedHash) {
    alerts.push({
      code: "MALFORMED_ENVELOPE",
      severity: "HIGH",
      message: "Missing or empty packetHash.",
    });
  }

  const numericTtl = Number(ttl);
  if (
    ttl === undefined ||
    ttl === null ||
    !Number.isFinite(numericTtl) ||
    numericTtl <= 0 ||
    numericTtl > MAX_TTL
  ) {
    alerts.push({
      code: "ANOMALOUS_TTL",
      severity: "HIGH",
      message: `TTL must be between 1 and ${MAX_TTL} (received: ${String(ttl)}).`,
    });
  }

  const numericPayloadBytes = Number(payloadBytes);
  if (
    payloadBytes !== undefined &&
    payloadBytes !== null &&
    Number.isFinite(numericPayloadBytes) &&
    numericPayloadBytes > MAX_PAYLOAD_BYTES
  ) {
    alerts.push({
      code: "OVERSIZED_PAYLOAD",
      severity: "HIGH",
      message: `Payload size ${numericPayloadBytes} bytes exceeds ${MAX_PAYLOAD_BYTES} byte limit.`,
    });
  }

  if (normalizedHash) {
    const existing = seenPackets.get(normalizedHash);
    if (existing && now - existing.firstSeenAt <= REPLAY_WINDOW_MS) {
      existing.count += 1;
      existing.lastSeenAt = now;
      if (sourceDevice) existing.sourceDevices.add(String(sourceDevice));

      // Flag duplicates as MEDIUM so normal mesh gossip dedup reaches idempotency;
      // escalate to HIGH once rapid repeat count signals a replay flood.
      const severity = existing.count >= REPLAY_FLOOD_BLOCK_THRESHOLD ? "HIGH" : "MEDIUM";
      alerts.push({
        code: "DUPLICATE_REPLAY_FLOOD",
        severity,
        count: existing.count,
        message: `Packet hash seen ${existing.count} times within ${REPLAY_WINDOW_MS / 1000}s window.`,
      });
    } else {
      seenPackets.set(normalizedHash, {
        count: 1,
        firstSeenAt: now,
        lastSeenAt: now,
        sourceDevices: new Set(sourceDevice ? [String(sourceDevice)] : []),
      });
    }
  }

  const allowed = !alerts.some((a) => a.severity === "HIGH");
  const checkedAt = new Date(now).toISOString();

  totalInspected += 1;
  if (!allowed) totalBlocked += 1;

  recentEvents.unshift({
    packetHash: normalizedHash || null,
    sourceDevice: sourceDevice ? String(sourceDevice) : "unknown",
    ttl: ttl ?? null,
    payloadBytes: payloadBytes ?? null,
    allowed,
    alerts,
    checkedAt,
  });
  if (recentEvents.length > MAX_RECENT_EVENTS) {
    recentEvents.length = MAX_RECENT_EVENTS;
  }

  return res.json({
    allowed,
    packetHash: normalizedHash || null,
    alerts,
    checkedAt,
  });
});

// GET /api/mesh/alerts — list recent /api/mesh/inspect events (newest first)
router.get("/alerts", (_req, res) => {
  return res.json({
    total: totalInspected,
    blocked: totalBlocked,
    events: recentEvents,
  });
});

export default router;
