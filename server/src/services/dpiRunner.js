import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

function toNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function parseFlowsCsv(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (names) => headers.findIndex((h) => names.includes(h));

  const iProto = idx(["protocol", "proto"]);
  const iSrcIp = idx(["srcip", "src_ip", "sourceip", "source_ip"]);
  const iSrcPort = idx(["srcport", "src_port", "sourceport", "source_port"]);
  const iDstIp = idx(["dstip", "dst_ip", "destip", "dest_ip", "destinationip"]);
  const iDstPort = idx(["dstport", "dst_port", "destport", "dest_port", "destinationport"]);
  const iPackets = idx(["packets", "packetcount", "packet_count"]);
  const iBytes = idx(["bytes", "bytecount", "byte_count", "totalbytes"]);

  return lines.slice(1).map((line) => {
    const cols = line.split(",").map((c) => c.trim());
    return {
      protocol: (iProto >= 0 ? cols[iProto] : cols[0]) || "UNKNOWN",
      srcIp: (iSrcIp >= 0 ? cols[iSrcIp] : cols[1]) || "",
      srcPort: toNumber(iSrcPort >= 0 ? cols[iSrcPort] : cols[2]),
      dstIp: (iDstIp >= 0 ? cols[iDstIp] : cols[3]) || "",
      dstPort: toNumber(iDstPort >= 0 ? cols[iDstPort] : cols[4]),
      packets: toNumber(iPackets >= 0 ? cols[iPackets] : cols[5]),
      bytes: toNumber(iBytes >= 0 ? cols[iBytes] : cols[6]),
    };
  });
}

function normalizeFlow(raw) {
  return {
    protocol: String(raw.protocol ?? raw.proto ?? "UNKNOWN"),
    srcIp: String(raw.srcIp ?? raw.src_ip ?? raw.sourceIp ?? ""),
    srcPort: toNumber(raw.srcPort ?? raw.src_port ?? raw.sourcePort),
    dstIp: String(raw.dstIp ?? raw.dst_ip ?? raw.destIp ?? ""),
    dstPort: toNumber(raw.dstPort ?? raw.dst_port ?? raw.destPort),
    packets: toNumber(raw.packets ?? raw.packetCount ?? raw.packet_count),
    bytes: toNumber(raw.bytes ?? raw.byteCount ?? raw.byte_count),
  };
}

function normalizeAlert(raw) {
  if (typeof raw === "string") {
    return {
      rule: raw,
      _matches: [raw],
      protocol: "UNKNOWN",
      srcIp: "",
      srcPort: 0,
      dstIp: "",
      dstPort: 0,
      packetNumber: 0,
      snippet: raw,
    };
  }

  const matches = Array.isArray(raw.matches)
    ? raw.matches.map((m) => String(m)).filter((m) => m.length > 0)
    : [];

  const rule =
    matches.length > 0
      ? matches.join(", ")
      : String(raw.rule ?? raw.signature ?? raw.pattern ?? "UNKNOWN");

  return {
    rule,
    _matches: matches.length > 0 ? matches : [rule],
    protocol: String(raw.protocol ?? raw.proto ?? "UNKNOWN"),
    srcIp: String(raw.srcIp ?? raw.src_ip ?? ""),
    srcPort: toNumber(raw.srcPort ?? raw.src_port),
    dstIp: String(raw.dstIp ?? raw.dst_ip ?? ""),
    dstPort: toNumber(raw.dstPort ?? raw.dst_port),
    packetNumber: toNumber(raw.packetNumber ?? raw.packet_number ?? raw.packetIndex),
    snippet: String(raw.snippet ?? raw.payload ?? raw.message ?? ""),
  };
}

function buildProtocolBreakdown(flows) {
  const map = new Map();
  let grandTotalBytes = 0;

  for (const flow of flows) {
    grandTotalBytes += flow.bytes;
    const entry = map.get(flow.protocol) || {
      protocol: flow.protocol,
      flows: 0,
      packets: 0,
      bytes: 0,
    };
    entry.flows += 1;
    entry.packets += flow.packets;
    entry.bytes += flow.bytes;
    map.set(flow.protocol, entry);
  }

  return Array.from(map.values())
    .map((item) => ({
      ...item,
      sharePct:
        grandTotalBytes > 0
          ? Number(((item.bytes / grandTotalBytes) * 100).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes);
}

function buildSignatureCounts(alerts) {
  const counts = new Map();
  for (const alert of alerts) {
    const rules =
      Array.isArray(alert._matches) && alert._matches.length > 0
        ? alert._matches
        : [alert.rule];
    for (const r of rules) {
      counts.set(r, (counts.get(r) || 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([rule, count]) => ({ rule, count }))
    .sort((a, b) => b.count - a.count);
}

async function readIfExists(filePath) {
  try {
    return await fs.readFile(filePath, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return null;
    throw err;
  }
}

export async function runDpiScan(pcapPath) {
  const javaBin = process.env.JAVA_BIN || "java";
  const javaOpts = (process.env.JAVA_OPTS || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const jarPath = path.resolve(
    process.cwd(),
    process.env.DPI_JAR_PATH || "../target/java-dpi-engine-1.0-SNAPSHOT-all.jar"
  );
  const rulesPath = path.resolve(
    process.cwd(),
    process.env.RULES_PATH || "../rules.txt"
  );

  try {
    await fs.access(jarPath);
  } catch {
    throw new Error(
      `DPI JAR not found at ${jarPath}. Build it from the project root with: mvn clean package`
    );
  }

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), "dpi-scan-"));

  try {
    const rulesContent = await readIfExists(rulesPath);
    if (rulesContent !== null) {
      await fs.writeFile(path.join(workDir, "rules.txt"), rulesContent, "utf8");
    }

    const args = [...javaOpts, "-jar", jarPath, pcapPath, rulesPath];

    const startedAt = Date.now();
    await execFileAsync(javaBin, args, {
      cwd: workDir,
      timeout: 120_000,
      maxBuffer: 10 * 1024 * 1024,
    });
    const fallbackElapsedMs = Date.now() - startedAt;

    const reportText = await readIfExists(path.join(workDir, "report.json"));
    const flowsCsvText = await readIfExists(path.join(workDir, "flows.csv"));

    if (!reportText && !flowsCsvText) {
      throw new Error("DPI engine finished but produced neither report.json nor flows.csv.");
    }

    const report = reportText ? JSON.parse(reportText) : {};

    const rawFlows = Array.isArray(report.flows)
      ? report.flows.map(normalizeFlow)
      : flowsCsvText
        ? parseFlowsCsv(flowsCsvText)
        : [];

    const rawAlerts = Array.isArray(report.alerts)
      ? report.alerts.map(normalizeAlert)
      : [];

    const totalBytes = toNumber(
      report.totalBytes ?? report.bytesProcessed,
      rawFlows.reduce((sum, f) => sum + f.bytes, 0)
    );
    const packetsRead = toNumber(
      report.packetsRead ?? report.totalPackets ?? report.packetsProcessed,
      rawFlows.reduce((sum, f) => sum + f.packets, 0)
    );
    const elapsedMs = toNumber(
      report.elapsedMs ?? report.durationMs,
      fallbackElapsedMs
    );
    const elapsedSec = elapsedMs > 0 ? elapsedMs / 1000 : 0;

    const summary = {
      packetsRead,
      activeFlows: toNumber(report.activeFlows ?? report.totalFlows, rawFlows.length),
      evictedFlows: toNumber(report.evictedFlows, 0),
      alertsCount: toNumber(report.alertsCount ?? report.totalAlerts, rawAlerts.length),
      totalBytes,
      elapsedMs,
      packetsPerSec: toNumber(
        report.packetsPerSec ?? report.throughputPps,
        elapsedSec > 0 ? Number((packetsRead / elapsedSec).toFixed(2)) : 0
      ),
      mbPerSec: toNumber(
        report.mbPerSec ?? report.throughputMbps,
        elapsedSec > 0
          ? Number((totalBytes / (1024 * 1024) / elapsedSec).toFixed(3))
          : 0
      ),
      protocolBreakdown:
        Array.isArray(report.protocolBreakdown) && report.protocolBreakdown.length > 0
          ? report.protocolBreakdown
          : buildProtocolBreakdown(rawFlows),
      signatureCounts:
        Array.isArray(report.signatureCounts) && report.signatureCounts.length > 0
          ? report.signatureCounts
          : buildSignatureCounts(rawAlerts),
    };

    const alerts = rawAlerts.map(({ _matches, ...rest }) => rest);

    return { summary, flows: rawFlows, alerts };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true });
  }
}