import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  Download,
  FileCode2,
  Layers,
  Moon,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { deleteScan, fetchScanById, fetchScans, uploadPcap } from "./api.js";
import MeshGuardView from "./MeshGuardView.jsx";

const PROTO_STYLES = {
  UDP: {
    bar: "bg-[#d6f53b]",
    dot: "bg-[#141412] dark:bg-[#d6f53b]",
    orb: "bg-[#d6f53b] text-[#141412]",
    badge: "bg-[#d6f53b]/35 text-[#141412] border-[#b7d61e]/50 dark:bg-[#d6f53b]/20 dark:text-[#e1fa5e] dark:border-[#d6f53b]/40",
  },
  TCP: {
    bar: "bg-[#141412] dark:bg-[#f4f2ec]",
    dot: "bg-[#141412] dark:bg-[#f4f2ec]",
    orb: "bg-[#141412] text-[#d6f53b] dark:bg-[#f4f2ec] dark:text-[#141412]",
    badge: "bg-[#141412] text-white border-[#141412] dark:bg-white/15 dark:text-[#f4f2ec] dark:border-white/25",
  },
  IGMP: {
    bar: "bg-[#7f8b67] dark:bg-[#9fb07e]",
    dot: "bg-[#7f8b67]",
    orb: "bg-[#eeece5] text-[#141412] dark:bg-[#2a2e23] dark:text-[#d8e3bf]",
    badge: "bg-[#e7eadc] text-[#3a422b] border-[#cfd5c0] dark:bg-[#2a2e23] dark:text-[#d5e0bc] dark:border-[#414736]",
  },
  ICMP: {
    bar: "bg-[#a7a499] dark:bg-[#7d7b72]",
    dot: "bg-[#a7a499]",
    orb: "bg-[#e5e2d9] text-[#141412] dark:bg-[#2a2b27] dark:text-[#d9d7ce]",
    badge: "bg-[#eeece5] text-[#4d4b44] border-[#d9d5c9] dark:bg-white/10 dark:text-[#cfccc2] dark:border-white/15",
  },
};

const DEFAULT_PROTO_STYLE = {
  bar: "bg-[#8f8d84]",
  dot: "bg-[#8f8d84]",
  orb: "bg-[#eeece5] text-[#141412] dark:bg-white/10 dark:text-[#f4f2ec]",
  badge: "bg-[#eeece5] text-[#4d4b44] border-[#d9d5c9] dark:bg-white/10 dark:text-[#cfccc2] dark:border-white/15",
};

function formatBytes(bytes = 0) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** idx;
  return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

function formatDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCompact(num = 0) {
  if (!Number.isFinite(num)) return "0";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toLocaleString();
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function escapeCsv(value) {
  const str = String(value ?? "");
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function StatusPill({ status, inverted = false }) {
  if (inverted) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141412] px-2.5 py-0.5 text-[11px] font-medium capitalize text-white">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            status === "completed"
              ? "bg-[#d6f53b]"
              : status === "failed"
                ? "bg-rose-400"
                : "bg-amber-300"
          }`}
        />
        {status}
      </span>
    );
  }

  const cls =
    status === "completed"
      ? "bg-[#e7f2b5] text-[#283300] border-[#c8e063] dark:bg-[#d6f53b]/20 dark:text-[#e1fa5e] dark:border-[#d6f53b]/35"
      : status === "failed"
        ? "bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/35"
        : "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/35";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${cls}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "completed"
            ? "bg-[#5f7d00] dark:bg-[#d6f53b]"
            : status === "failed"
              ? "bg-rose-600 dark:bg-rose-400"
              : "bg-amber-600 dark:bg-amber-300"
        }`}
      />
      {status}
    </span>
  );
}

function ScanArtwork({ variant = 0 }) {
  if (variant % 3 === 0) {
    return (
      <svg viewBox="0 0 280 210" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id="s0-bg" cx="65%" cy="35%" r="75%">
            <stop offset="0%" stopColor="#f8f8f5" />
            <stop offset="100%" stopColor="#dfddd5" />
          </radialGradient>
          <radialGradient id="s0-orb" cx="40%" cy="35%" r="60%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="62%" stopColor="#d2d0c7" />
            <stop offset="100%" stopColor="#9f9d94" />
          </radialGradient>
        </defs>
        <rect width="280" height="210" fill="url(#s0-bg)" />
        <ellipse
          cx="142"
          cy="106"
          rx="105"
          ry="44"
          transform="rotate(-14 142 106)"
          fill="none"
          stroke="#141412"
          strokeOpacity="0.16"
          strokeWidth="1"
        />
        <circle cx="145" cy="96" r="54" fill="url(#s0-orb)" />
        <rect
          x="64"
          y="78"
          width="160"
          height="24"
          rx="12"
          transform="rotate(-6 144 90)"
          fill="#d6f53b"
          fillOpacity="0.9"
        />
        <circle cx="212" cy="54" r="6" fill="#141412" />
        <circle cx="72" cy="138" r="4" fill="#141412" fillOpacity="0.45" />
      </svg>
    );
  }

  if (variant % 3 === 1) {
    return (
      <svg viewBox="0 0 280 210" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id="s1-bg" cx="50%" cy="45%" r="70%">
            <stop offset="0%" stopColor="#edf1da" />
            <stop offset="100%" stopColor="#cfd3c4" />
          </radialGradient>
        </defs>
        <rect width="280" height="210" fill="url(#s1-bg)" />
        <g transform="translate(140 98)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-28"
              rx="18"
              ry="42"
              transform={`rotate(${deg})`}
              fill={deg % 90 === 0 ? "#ffffff" : "#dce5aa"}
              fillOpacity="0.72"
              stroke="#525a3d"
              strokeOpacity="0.18"
              strokeWidth="0.8"
            />
          ))}
          <circle r="13" fill="#141412" />
          <circle r="5" fill="#d6f53b" />
        </g>
        <circle cx="140" cy="98" r="78" fill="none" stroke="#141412" strokeOpacity="0.12" strokeDasharray="3 4" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 280 210" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="s2-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#262822" />
          <stop offset="100%" stopColor="#111210" />
        </linearGradient>
        <radialGradient id="s2-glow" cx="65%" cy="38%" r="55%">
          <stop offset="0%" stopColor="#d6f53b" stopOpacity="0.65" />
          <stop offset="60%" stopColor="#a7c421" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#111210" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="280" height="210" fill="url(#s2-bg)" />
      <rect width="280" height="210" fill="url(#s2-glow)" />
      <path
        d="M-10 155 C60 65, 130 175, 290 50"
        fill="none"
        stroke="#d6f53b"
        strokeOpacity="0.75"
        strokeWidth="1.6"
      />
      <path
        d="M-10 120 C85 45, 155 150, 290 82"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.28"
        strokeWidth="1.2"
      />
      <circle cx="192" cy="79" r="32" fill="#d6f53b" fillOpacity="0.2" stroke="#d6f53b" strokeWidth="1" />
      <circle cx="192" cy="79" r="10" fill="#d6f53b" />
      <circle cx="105" cy="116" r="5" fill="#ffffff" fillOpacity="0.75" />
    </svg>
  );
}

function HeroVisual({ scansCount, packetsRead, activeFlows, darkMode }) {
  return (
    <div className="relative h-[300px] w-full overflow-hidden rounded-[32px] border border-[#e4e1d7] bg-[#efede7] transition dark:border-white/10 dark:bg-[#171914] sm:h-[340px]">
      <svg
        viewBox="0 0 640 420"
        className="h-full w-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="hero-soft" cx="55%" cy="48%" r="60%">
            <stop offset="0%" stopColor={darkMode ? "#262a20" : "#ffffff"} stopOpacity="0.95" />
            <stop offset="65%" stopColor={darkMode ? "#191b16" : "#e9e6dd"} stopOpacity="0.92" />
            <stop offset="100%" stopColor={darkMode ? "#111210" : "#dedad0"} stopOpacity="1" />
          </radialGradient>
          <radialGradient id="hero-sphere" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor={darkMode ? "#f5f4ee" : "#ffffff"} />
            <stop offset="45%" stopColor={darkMode ? "#4e5246" : "#d9d7ce"} />
            <stop offset="85%" stopColor={darkMode ? "#1b1d18" : "#262823"} />
            <stop offset="100%" stopColor="#0f100e" />
          </radialGradient>
          <radialGradient id="hero-lime-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#d6f53b" stopOpacity={darkMode ? "0.85" : "1"} />
            <stop offset="70%" stopColor="#cbe931" stopOpacity={darkMode ? "0.45" : "0.9"} />
            <stop offset="100%" stopColor="#cbe931" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hero-petal" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={darkMode ? "#d6f53b" : "#ffffff"} stopOpacity={darkMode ? "0.22" : "0.96"} />
            <stop offset="55%" stopColor={darkMode ? "#2b2f26" : "#f2f0e9"} stopOpacity={darkMode ? "0.6" : "0.9"} />
            <stop offset="100%" stopColor={darkMode ? "#141512" : "#cbc8bc"} stopOpacity={darkMode ? "0.2" : "0.6"} />
          </linearGradient>
        </defs>

        <rect width="640" height="420" fill="url(#hero-soft)" />

        {/* Signature acid-lime editorial circle */}
        <circle cx="295" cy="195" r="142" fill="url(#hero-lime-glow)" />
        <circle cx="295" cy="195" r="118" fill="#d6f53b" fillOpacity={darkMode ? "0.85" : "1"} />

        {/* Delicate orbital rings */}
        <ellipse
          cx="320"
          cy="210"
          rx="270"
          ry="92"
          transform="rotate(-16 320 210)"
          fill="none"
          stroke={darkMode ? "#ffffff" : "#141412"}
          strokeOpacity={darkMode ? "0.24" : "0.22"}
          strokeWidth="1.2"
        />
        <ellipse
          cx="310"
          cy="220"
          rx="220"
          ry="135"
          transform="rotate(14 310 220)"
          fill="none"
          stroke={darkMode ? "#d6f53b" : "#141412"}
          strokeOpacity={darkMode ? "0.22" : "0.1"}
          strokeWidth="1"
        />

        {/* Sculptural translucent packet ribbons */}
        <path
          d="M150 385 C205 245, 315 240, 395 65 C430 155, 415 280, 300 390 Z"
          fill="url(#hero-petal)"
        />
        <path
          d="M345 395 C395 290, 485 215, 620 210 C550 305, 465 385, 355 415 Z"
          fill="url(#hero-petal)"
          opacity="0.92"
        />
        <path
          d="M235 305 C295 190, 410 175, 535 125"
          fill="none"
          stroke={darkMode ? "#d6f53b" : "#141412"}
          strokeWidth="1.2"
          strokeOpacity={darkMode ? "0.5" : "0.35"}
        />

        {/* Central glass/obsidian packet node */}
        <circle cx="322" cy="198" r="82" fill="url(#hero-sphere)" />
        <circle cx="322" cy="198" r="82" fill="none" stroke="#ffffff" strokeOpacity={darkMode ? "0.28" : "0.4"} strokeWidth="1" />
        <ellipse
          cx="322"
          cy="198"
          rx="108"
          ry="32"
          transform="rotate(-18 322 198)"
          fill="none"
          stroke="#d6f53b"
          strokeWidth="2.4"
        />

        {/* Accent node markers */}
        <circle cx="218" cy="233" r="6" fill={darkMode ? "#ffffff" : "#141412"} />
        <circle cx="424" cy="164" r="7" fill="#d6f53b" stroke={darkMode ? "#111210" : "#141412"} strokeWidth="1.5" />
        <circle cx="480" cy="144" r="4" fill={darkMode ? "#d6f53b" : "#141412"} fillOpacity="0.7" />
        <circle cx="170" cy="148" r="4" fill={darkMode ? "#ffffff" : "#141412"} fillOpacity="0.5" />

        {/* 4-point editorial star */}
        <path
          d="M465 86 L468.5 96.5 L479 100 L468.5 103.5 L465 114 L461.5 103.5 L451 100 L461.5 96.5 Z"
          fill={darkMode ? "#d6f53b" : "#141412"}
        />
      </svg>

      {/* Floating collector-style telemetry badge */}
      <div className="absolute right-4 top-4 flex items-center gap-3 rounded-full border border-white/80 bg-white/92 py-2 pl-2.5 pr-4 shadow-[0_12px_32px_rgba(20,20,18,0.08)] backdrop-blur dark:border-white/15 dark:bg-[#141512]/90 sm:right-6 sm:top-6">
        <div className="flex -space-x-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#141412] text-[#d6f53b] dark:border-[#141512]">
            <Activity className="h-3.5 w-3.5" />
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#d6f53b] text-[#141412] dark:border-[#141512]">
            <Layers className="h-3.5 w-3.5" />
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#eeece5] text-[#141412] dark:border-[#141512] dark:bg-[#2a2c26] dark:text-[#f4f2ec]">
            <Radio className="h-3.5 w-3.5" />
          </span>
        </div>
        <div className="leading-tight">
          <p className="text-sm font-bold tracking-tight text-[#141412] dark:text-[#f4f2ec]">
            {packetsRead > 0 ? formatCompact(packetsRead) : scansCount}
            {packetsRead > 0 ? "+" : ""}
          </p>
          <p className="text-[10px] font-medium text-[#6c6a62] dark:text-[#a2a096]">
            {packetsRead > 0 ? `${activeFlows} active flows` : "saved scans"}
          </p>
        </div>
      </div>

      {/* Bottom subtle status chip */}
      <div className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full border border-[#e4e1d7] bg-white/88 px-3.5 py-1.5 text-[11px] font-medium text-[#141412] backdrop-blur dark:border-white/15 dark:bg-[#141512]/88 dark:text-[#f4f2ec] sm:bottom-6 sm:left-6">
        <span className="h-2 w-2 rounded-full bg-[#b8dc14] dark:bg-[#d6f53b]" />
        <span>Live engine &middot; pcap4j + MongoDB</span>
      </div>
    </div>
  );
}

export default function App() {
  const [scans, setScans] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [detail, setDetail] = useState({ scan: null, flows: [], alerts: [] });
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("flows");
  const [activeView, setActiveView] = useState("dashboard");
  const [search, setSearch] = useState("");
  const [protocolFilter, setProtocolFilter] = useState("ALL");
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem("dpi-theme") === "dark";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
    try {
      localStorage.setItem("dpi-theme", darkMode ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  const fileInputRef = useRef(null);
  const detailReqRef = useRef(0);
  const explorerRef = useRef(null);

  const loadScanDetail = useCallback(async (id) => {
    const reqId = ++detailReqRef.current;
    setLoadingDetail(true);
    setError("");
    try {
      const data = await fetchScanById(id);
      if (detailReqRef.current === reqId) {
        setDetail({
          scan: data.scan || null,
          flows: data.flows || [],
          alerts: data.alerts || [],
        });
      }
    } catch (err) {
      if (detailReqRef.current === reqId) {
        setError(err.message || "Failed to load scan details.");
      }
    } finally {
      if (detailReqRef.current === reqId) {
        setLoadingDetail(false);
      }
    }
  }, []);

  const loadScans = useCallback(
    async (selectFirstIfEmpty = false) => {
      setLoadingList(true);
      setError("");
      try {
        const list = await fetchScans();
        setScans(list);
        if (selectFirstIfEmpty && list.length > 0) {
          setSelectedId(list[0]._id);
          await loadScanDetail(list[0]._id);
        }
      } catch (err) {
        setError(
          `Could not reach backend API (${err.message}). Make sure server is running on port 5000.`
        );
      } finally {
        setLoadingList(false);
      }
    },
    [loadScanDetail]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await fetchScans();
        if (!active) return;
        setScans(list);
        setLoadingList(false);
        if (list.length > 0) {
          setSelectedId(list[0]._id);
          setLoadingDetail(true);
          const data = await fetchScanById(list[0]._id);
          if (!active) return;
          setDetail({
            scan: data.scan || null,
            flows: data.flows || [],
            alerts: data.alerts || [],
          });
          setLoadingDetail(false);
        }
      } catch (err) {
        if (!active) return;
        setError(
          `Could not reach backend API (${err.message}). Make sure server is running on port 5000.`
        );
        setLoadingList(false);
        setLoadingDetail(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleSelectScan(id) {
    setSelectedId(id);
    setSearch("");
    setProtocolFilter("ALL");
    await loadScanDetail(id);
  }

  async function handleUploadChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setError("");
    try {
      const data = await uploadPcap(file);
      const created = data.scan;
      setScans((prev) => [created, ...prev.filter((s) => s._id !== created._id)]);
      setSelectedId(created._id);
      setDetail({
        scan: created,
        flows: data.flows || [],
        alerts: data.alerts || [],
      });
      setSearch("");
      setProtocolFilter("ALL");
      setActiveTab("flows");
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteScan(e, id) {
    e.stopPropagation();
    setError("");
    try {
      await deleteScan(id);
      const remaining = scans.filter((s) => s._id !== id);
      setScans(remaining);
      if (selectedId === id) {
        if (remaining.length > 0) {
          setSelectedId(remaining[0]._id);
          await loadScanDetail(remaining[0]._id);
        } else {
          setSelectedId(null);
          setDetail({ scan: null, flows: [], alerts: [] });
        }
      }
    } catch (err) {
      setError(err.message || "Failed to delete scan.");
    }
  }

  function jumpToExplorer(tab) {
    setActiveTab(tab);
    explorerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const activeScan = detail.scan;

  const availableProtocols = useMemo(() => {
    const set = new Set();
    detail.flows.forEach((f) => set.add(f.protocol));
    detail.alerts.forEach((a) => set.add(a.protocol));
    return ["ALL", ...Array.from(set).sort()];
  }, [detail.flows, detail.alerts]);

  const filteredFlows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return detail.flows.filter((f) => {
      if (protocolFilter !== "ALL" && f.protocol !== protocolFilter) return false;
      if (!q) return true;
      return (
        f.protocol.toLowerCase().includes(q) ||
        f.srcIp.toLowerCase().includes(q) ||
        f.dstIp.toLowerCase().includes(q) ||
        String(f.srcPort).includes(q) ||
        String(f.dstPort).includes(q)
      );
    });
  }, [detail.flows, protocolFilter, search]);

  const filteredAlerts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return detail.alerts.filter((a) => {
      if (protocolFilter !== "ALL" && a.protocol !== protocolFilter) return false;
      if (!q) return true;
      return (
        a.rule.toLowerCase().includes(q) ||
        a.protocol.toLowerCase().includes(q) ||
        a.srcIp.toLowerCase().includes(q) ||
        a.dstIp.toLowerCase().includes(q) ||
        String(a.srcPort).includes(q) ||
        String(a.dstPort).includes(q)
      );
    });
  }, [detail.alerts, protocolFilter, search]);

  const maxSigCount = useMemo(
    () => Math.max(1, ...(activeScan?.signatureCounts || []).map((s) => s.count)),
    [activeScan]
  );

  function handleExportJson() {
    if (!activeScan) return;
    const baseName = activeScan.originalFileName.replace(/\.(pcapng|pcap|cap)$/i, "");
    downloadFile(
      JSON.stringify(detail, null, 2),
      `${baseName}-report.json`,
      "application/json"
    );
  }

  function handleExportCsv() {
    if (!activeScan) return;
    const baseName = activeScan.originalFileName.replace(/\.(pcapng|pcap|cap)$/i, "");
    const header = ["protocol", "srcIp", "srcPort", "dstIp", "dstPort", "packets", "bytes"];
    const rows = detail.flows.map((f) => header.map((key) => escapeCsv(f[key])).join(","));
    downloadFile(
      [header.join(","), ...rows].join("\n"),
      `${baseName}-flows.csv`,
      "text/csv;charset=utf-8"
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#141412] transition-colors duration-200 dark:bg-[#0e0f0d] dark:text-[#f4f2ec]">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pcap,.pcapng,.cap"
        onChange={handleUploadChange}
        className="hidden"
      />

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[#e4e1d7]/80 bg-[#f6f4ef]/90 backdrop-blur-md transition-colors duration-200 dark:border-white/10 dark:bg-[#0e0f0d]/90">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a
            href="#top"
            onClick={() => setActiveView("dashboard")}
            className="flex items-center gap-2.5 text-[#141412] dark:text-[#f4f2ec]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#141412] text-[#d6f53b] dark:bg-[#d6f53b] dark:text-[#141412]">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-[17px] font-semibold tracking-[-0.02em]">
              Java DPI <span className="font-normal text-[#6c6a62] dark:text-[#a2a096]">Engine</span>
            </span>
          </a>

          <nav className="hidden items-center gap-7 text-[13px] font-medium text-[#52514a] dark:text-[#b2b0a6] md:flex">
            <a
              href="#history"
              onClick={() => setActiveView("dashboard")}
              className="transition hover:text-[#141412] dark:hover:text-[#d6f53b]"
            >
              History
            </a>
            <a
              href="#overview"
              onClick={() => setActiveView("dashboard")}
              className="transition hover:text-[#141412] dark:hover:text-[#d6f53b]"
            >
              Overview
            </a>
            <a
              href="#signatures"
              onClick={() => setActiveView("dashboard")}
              className="transition hover:text-[#141412] dark:hover:text-[#d6f53b]"
            >
              Signatures
            </a>
            <a
              href="#explorer"
              onClick={() => {
                setActiveView("dashboard");
                setActiveTab("flows");
              }}
              className="transition hover:text-[#141412] dark:hover:text-[#d6f53b]"
            >
              Flows
            </a>
            <a
              href="#explorer"
              onClick={() => {
                setActiveView("dashboard");
                setActiveTab("alerts");
              }}
              className="transition hover:text-[#141412] dark:hover:text-[#d6f53b]"
            >
              Alerts
            </a>
            <button
              type="button"
              onClick={() => setActiveView("mesh")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                activeView === "mesh"
                  ? "bg-[#141412] text-[#d6f53b] dark:bg-[#d6f53b] dark:text-[#141412]"
                  : "border border-[#ddd9ce] bg-white text-[#141412] hover:border-[#141412]/40 hover:bg-[#eeece5] dark:border-white/15 dark:bg-[#171815] dark:text-[#f4f2ec] dark:hover:border-[#d6f53b]/50"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  activeView === "mesh"
                    ? "animate-pulse bg-[#d6f53b] dark:bg-[#141412]"
                    : "bg-[#9ab812] dark:bg-[#d6f53b]"
                }`}
              />
              Mesh Guard
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView((v) => (v === "mesh" ? "dashboard" : "mesh"))}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition md:hidden ${
                activeView === "mesh"
                  ? "bg-[#141412] text-[#d6f53b] dark:bg-[#d6f53b] dark:text-[#141412]"
                  : "border border-[#ddd9ce] bg-white text-[#141412] dark:border-white/15 dark:bg-[#171815] dark:text-[#f4f2ec]"
              }`}
            >
              Mesh Guard
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
              aria-pressed={darkMode}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#ddd9ce] bg-white text-[#141412] transition hover:border-[#141412]/30 hover:bg-[#eeece5] dark:border-white/15 dark:bg-[#171815] dark:text-[#d6f53b] dark:hover:border-[#d6f53b]/50 dark:hover:bg-[#22241f]"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => loadScans(false)}
              title="Refresh scan history"
              aria-label="Refresh scan history"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#ddd9ce] bg-white text-[#141412] transition hover:border-[#141412]/30 hover:bg-[#eeece5] dark:border-white/15 dark:bg-[#171815] dark:text-[#f4f2ec] dark:hover:border-white/30 dark:hover:bg-[#22241f]"
            >
              <RefreshCw className={`h-4 w-4 ${loadingList ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2.5 rounded-full bg-[#141412] py-1.5 pl-4 pr-1.5 text-[13px] font-medium text-white transition hover:bg-[#2a2b26] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#d6f53b] dark:text-[#141412] dark:hover:bg-[#c8e928]"
            >
              <span>{uploading ? "Scanning PCAP..." : "Upload .pcap"}</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#141412] dark:bg-[#141412] dark:text-[#d6f53b]">
                <Upload className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="mx-auto max-w-[1240px] space-y-12 px-5 pb-16 pt-8 sm:px-8 sm:pt-10">
        {activeView === "mesh" ? (
          <MeshGuardView />
        ) : (
        <>
        {/* Error banner */}
        {error && (
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-rose-300/80 bg-rose-50 px-5 py-3.5 text-sm text-rose-900 shadow-sm dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:bg-rose-500/20 dark:text-rose-100 dark:hover:bg-rose-500/30"
            >
              <X className="h-3.5 w-3.5" />
              Dismiss
            </button>
          </div>
        )}

        {/* HERO SECTION */}
        <section className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-6 lg:col-span-5">
            <h1 className="text-[44px] font-medium leading-[1.03] tracking-[-0.04em] text-[#141412] dark:text-[#f4f2ec] sm:text-[56px]">
              Inspect
              <br />
              Packet Traffic
            </h1>
            <p className="max-w-sm text-[17px] font-normal tracking-[-0.01em] text-[#6c6a62] dark:text-[#a2a096]">
              Capture. Track. Detect. Bounded LRU/TTL flow analysis paired with real-time signature triage.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-3 rounded-full bg-[#141412] py-2 pl-5 pr-2 text-sm font-medium text-white transition hover:bg-[#2a2b26] disabled:opacity-60 dark:bg-[#d6f53b] dark:text-[#141412] dark:hover:bg-[#c8e928]"
              >
                <span>{uploading ? "Scanning..." : "+ Upload .pcap"}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#141412] dark:bg-[#141412] dark:text-[#d6f53b]">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => jumpToExplorer("flows")}
                className="inline-flex items-center gap-2 rounded-full border border-[#d4d0c4] bg-white px-5 py-3 text-sm font-medium text-[#141412] transition hover:border-[#141412]/40 hover:bg-[#eeece5] dark:border-white/15 dark:bg-[#171815] dark:text-[#f4f2ec] dark:hover:border-white/30 dark:hover:bg-[#22241f]"
              >
                Explore flows
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <HeroVisual
              scansCount={scans.length}
              packetsRead={activeScan?.packetsRead || 0}
              activeFlows={activeScan?.activeFlows || 0}
              darkMode={darkMode}
            />
          </div>
        </section>

        {/* SCAN HISTORY ("Featured Artists" inspired horizontal gallery) */}
        <section id="history" className="scroll-mt-24">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col justify-between py-2 lg:col-span-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7a776d] dark:text-[#8f8d83]">
                  Scan History
                </p>
                <h2 className="mt-2.5 text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[#141412] dark:text-[#f4f2ec]">
                  Captures shaping your triage
                </h2>
                <p className="mt-3 text-xs leading-relaxed text-[#6c6a62] dark:text-[#a2a096]">
                  Select any saved capture to inspect flows, byte shares, and triggered rules.
                </p>
              </div>

              <div className="mt-6 flex items-center gap-3 text-xs font-medium text-[#141412] dark:text-[#f4f2ec]">
                <span className="rounded-full bg-[#eeece5] px-3 py-1 dark:bg-white/10">
                  {scans.length} {scans.length === 1 ? "capture" : "captures"}
                </span>
                <button
                  type="button"
                  onClick={() => loadScans(false)}
                  className="inline-flex items-center gap-1 text-[#52514a] transition hover:text-[#141412] dark:text-[#a2a096] dark:hover:text-[#d6f53b]"
                >
                  Refresh <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-9">
              {loadingList ? (
                <div className="flex h-56 items-center justify-center rounded-[28px] border border-[#e4e1d7] bg-white text-sm text-[#6c6a62] dark:border-white/10 dark:bg-[#171815] dark:text-[#a2a096]">
                  Loading scan history...
                </div>
              ) : scans.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center rounded-[28px] border border-dashed border-[#cfcac0] bg-white/70 p-8 text-center dark:border-white/15 dark:bg-[#171815]/70">
                  <p className="text-base font-medium text-[#141412] dark:text-[#f4f2ec]">No scans saved yet</p>
                  <p className="mt-1.5 text-xs text-[#6c6a62] dark:text-[#a2a096]">
                    Upload a <span className="font-mono text-[#141412] dark:text-[#d6f53b]">.pcap</span>,{" "}
                    <span className="font-mono text-[#141412] dark:text-[#d6f53b]">.pcapng</span>, or{" "}
                    <span className="font-mono text-[#141412] dark:text-[#d6f53b]">.cap</span> file to start inspecting.
                  </p>
                </div>
              ) : (
                <div className="flex gap-4 overflow-x-auto pb-2 lg:grid lg:grid-cols-3 lg:overflow-visible lg:pb-0">
                  {scans.slice(0, 6).map((scan, idx) => {
                    const isSelected = scan._id === selectedId;
                    return (
                      <div
                        key={scan._id}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleSelectScan(scan._id)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleSelectScan(scan._id);
                          }
                        }}
                        className={`group relative min-w-[240px] cursor-pointer overflow-hidden rounded-[26px] border bg-white transition dark:bg-[#171815] lg:min-w-0 ${
                          isSelected
                            ? "border-[#141412] ring-2 ring-[#d6f53b] dark:border-[#d6f53b]"
                            : "border-[#e4e1d7] hover:-translate-y-0.5 hover:border-[#141412]/40 hover:shadow-[0_14px_30px_rgba(20,20,18,0.06)] dark:border-white/10 dark:hover:border-white/30"
                        }`}
                      >
                        <div className="relative h-44 w-full overflow-hidden">
                          <ScanArtwork variant={idx} />
                          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
                            <StatusPill status={scan.status} inverted={idx % 3 === 2} />
                            <button
                              type="button"
                              onClick={(e) => handleDeleteScan(e, scan._id)}
                              title="Delete scan"
                              aria-label={`Delete ${scan.originalFileName}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#52514a] backdrop-blur transition hover:bg-rose-600 hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* Bottom glass overlay matching reference artist cards */}
                          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-[#141412]/80 via-[#141412]/35 to-transparent p-3.5 pt-10">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-white">
                                {scan.originalFileName}
                              </p>
                              <p className="text-[11px] text-white/80">
                                {formatDate(scan.createdAt)}
                              </p>
                            </div>
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition ${
                                isSelected
                                  ? "bg-[#d6f53b] text-[#141412]"
                                  : "bg-white text-[#141412] group-hover:bg-[#d6f53b]"
                              }`}
                            >
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between px-4 py-3 text-[11px] text-[#6c6a62] dark:text-[#a2a096]">
                          {scan.status === "completed" ? (
                            <>
                              <span>
                                <strong className="font-semibold text-[#141412] dark:text-[#f4f2ec]">
                                  {scan.packetsRead}
                                </strong>{" "}
                                pkts
                              </span>
                              <span>
                                <strong className="font-semibold text-[#141412] dark:text-[#f4f2ec]">
                                  {scan.activeFlows}
                                </strong>{" "}
                                flows
                              </span>
                              <span className="rounded-full bg-[#e9f5b2] px-2 py-0.5 font-semibold text-[#2d3800] dark:bg-[#d6f53b]/20 dark:text-[#e1fa5e]">
                                {scan.alertsCount} alerts
                              </span>
                            </>
                          ) : (
                            <span className="italic">
                              {scan.status === "failed" ? "Execution failed" : "In progress..."}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Overflow list if user has more than 6 scans */}
              {scans.length > 6 && (
                <div className="mt-4 rounded-2xl border border-[#e4e1d7] bg-white p-3 dark:border-white/10 dark:bg-[#171815]">
                  <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a776d] dark:text-[#8f8d83]">
                    Earlier Captures ({scans.length - 6})
                  </p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {scans.slice(6).map((scan) => {
                      const isSelected = scan._id === selectedId;
                      return (
                        <div
                          key={scan._id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectScan(scan._id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              handleSelectScan(scan._id);
                            }
                          }}
                          className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs transition ${
                            isSelected
                              ? "bg-[#d6f53b]/35 dark:bg-[#d6f53b]/20"
                              : "hover:bg-[#f6f4ef] dark:hover:bg-white/5"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="truncate font-medium text-[#141412] dark:text-[#f4f2ec]">
                              {scan.originalFileName}
                            </span>
                            <StatusPill status={scan.status} />
                          </div>
                          <div className="flex shrink-0 items-center gap-3 text-[11px] text-[#6c6a62] dark:text-[#a2a096]">
                            <span>{formatDate(scan.createdAt)}</span>
                            {scan.status === "completed" && (
                              <span>
                                {scan.packetsRead}p / {scan.activeFlows}f / {scan.alertsCount}a
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={(e) => handleDeleteScan(e, scan._id)}
                              className="rounded-full p-1 text-[#6c6a62] hover:bg-rose-100 hover:text-rose-700 dark:text-[#a2a096] dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                              aria-label={`Delete ${scan.originalFileName}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* SELECTED SCAN OVERVIEW ("Trending Collections" inspired Acid-Lime card + KPIs + Protocol list) */}
        <section id="overview" className="scroll-mt-24 space-y-6">
          {loadingDetail ? (
            <div className="rounded-[28px] border border-[#e4e1d7] bg-white p-14 text-center text-sm text-[#6c6a62] dark:border-white/10 dark:bg-[#171815] dark:text-[#a2a096]">
              Loading scan report...
            </div>
          ) : !activeScan ? (
            <div className="rounded-[28px] border border-dashed border-[#cfcac0] bg-white/70 p-14 text-center dark:border-white/15 dark:bg-[#171815]/70">
              <h2 className="text-xl font-medium tracking-[-0.02em] text-[#141412] dark:text-[#f4f2ec]">
                Ready to inspect network traffic
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#6c6a62] dark:text-[#a2a096]">
                Upload a <span className="font-mono text-[#141412] dark:text-[#d6f53b]">.pcap</span> capture to run the Java DPI engine and explore flows, protocols, and signature alerts.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Signature Acid-Lime Featured Scan Banner */}
                <div className="relative flex flex-col justify-between overflow-hidden rounded-[28px] bg-[#d6f53b] p-6 text-[#141412] lg:col-span-5">
                  <svg
                    viewBox="0 0 420 320"
                    className="pointer-events-none absolute -bottom-10 -right-10 h-64 w-64 opacity-25"
                    aria-hidden="true"
                  >
                    <ellipse
                      cx="210"
                      cy="160"
                      rx="180"
                      ry="72"
                      transform="rotate(-24 210 160)"
                      fill="none"
                      stroke="#141412"
                      strokeWidth="1.5"
                    />
                    <circle cx="230" cy="150" r="88" fill="none" stroke="#141412" strokeWidth="1" />
                    <path
                      d="M120 82 L123 91 L132 94 L123 97 L120 106 L117 97 L108 94 L117 91 Z"
                      fill="#141412"
                    />
                  </svg>

                  <div className="relative space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#141412]/70">
                        Selected Capture
                      </span>
                      <StatusPill status={activeScan.status} inverted />
                    </div>
                    <h2 className="break-words text-3xl font-medium leading-[1.1] tracking-[-0.03em]">
                      {activeScan.originalFileName}
                    </h2>
                    <p className="text-xs text-[#141412]/75">
                      Capture size: <strong>{formatBytes(activeScan.fileSizeBytes)}</strong> &middot;{" "}
                      Inspected: {formatDate(activeScan.createdAt)} &middot; Runtime:{" "}
                      <strong>{activeScan.elapsedMs} ms</strong>
                    </p>
                  </div>

                  {activeScan.status === "completed" && (
                    <div className="relative mt-8 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        className="inline-flex items-center gap-2 rounded-full bg-[#141412] py-1.5 pl-4 pr-1.5 text-xs font-medium text-white transition hover:bg-[#2a2b26]"
                      >
                        <span>Export CSV</span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#141412]">
                          <Download className="h-3 w-3" />
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleExportJson}
                        className="inline-flex items-center gap-2 rounded-full border border-[#141412]/25 bg-white/75 py-1.5 pl-4 pr-1.5 text-xs font-medium text-[#141412] backdrop-blur transition hover:bg-white"
                      >
                        <span>Export JSON</span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141412] text-white">
                          <FileCode2 className="h-3 w-3" />
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Right panel: Failed state OR 4 KPI cards + Protocol Breakdown */}
                {activeScan.status === "failed" ? (
                  <div className="flex flex-col justify-center rounded-[28px] border border-rose-300 bg-rose-50 p-8 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 lg:col-span-7">
                    <div className="flex items-center gap-2.5">
                      <ShieldAlert className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                      <h3 className="text-lg font-semibold">Scan failed</h3>
                    </div>
                    <p className="mt-2 text-sm text-rose-800/90 dark:text-rose-200/90">
                      {activeScan.errorMessage ||
                        "Unknown error occurred during Java DPI execution."}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-12 lg:col-span-7">
                    {/* 2×2 KPI Cards */}
                    <div className="grid grid-cols-2 gap-3.5 md:col-span-6">
                      <div className="flex flex-col justify-between rounded-[24px] border border-[#e4e1d7] bg-white p-5 dark:border-white/10 dark:bg-[#171815]">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a776d] dark:text-[#8f8d83]">
                          Packets Read
                        </p>
                        <div className="mt-3">
                          <p className="text-3xl font-semibold tracking-[-0.03em] text-[#141412] dark:text-[#f4f2ec]">
                            {activeScan.packetsRead.toLocaleString()}
                          </p>
                          <p className="mt-1 text-xs text-[#6c6a62] dark:text-[#a2a096]">
                            {formatBytes(activeScan.totalBytes)} inspected
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between rounded-[24px] border border-[#e4e1d7] bg-white p-5 dark:border-white/10 dark:bg-[#171815]">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a776d] dark:text-[#8f8d83]">
                          Active Flows
                        </p>
                        <div className="mt-3">
                          <p className="text-3xl font-semibold tracking-[-0.03em] text-[#141412] dark:text-[#f4f2ec]">
                            {activeScan.activeFlows.toLocaleString()}
                          </p>
                          <p className="mt-1 text-xs text-[#6c6a62] dark:text-[#a2a096]">
                            {activeScan.evictedFlows} evicted (LRU/TTL)
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between rounded-[24px] border border-[#e4e1d7] bg-white p-5 dark:border-white/10 dark:bg-[#171815]">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a776d] dark:text-[#8f8d83]">
                          Alerts Triggered
                        </p>
                        <div className="mt-3">
                          <p className="text-3xl font-semibold tracking-[-0.03em] text-[#141412] dark:text-[#d6f53b]">
                            {activeScan.alertsCount.toLocaleString()}
                          </p>
                          <p className="mt-1 text-xs text-[#6c6a62] dark:text-[#a2a096]">
                            {activeScan.signatureCounts?.length || 0} unique rules matched
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between rounded-[24px] border border-[#e4e1d7] bg-white p-5 dark:border-white/10 dark:bg-[#171815]">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a776d] dark:text-[#8f8d83]">
                          Throughput
                        </p>
                        <div className="mt-3">
                          <p className="text-2xl font-semibold tracking-[-0.03em] text-[#141412] dark:text-[#f4f2ec] sm:text-3xl">
                            {activeScan.packetsPerSec.toLocaleString()}
                            <span className="ml-1 text-xs font-normal text-[#6c6a62] dark:text-[#a2a096]">pkts/s</span>
                          </p>
                          <p className="mt-1 text-xs text-[#6c6a62] dark:text-[#a2a096]">
                            {activeScan.mbPerSec} MB/s
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Protocol Breakdown list styled like right-hand "Trending Collections" rows */}
                    <div className="flex flex-col rounded-[24px] border border-[#e4e1d7] bg-white p-5 dark:border-white/10 dark:bg-[#171815] md:col-span-6">
                      <div className="mb-4 flex items-center justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-[#141412] dark:text-[#f4f2ec]">
                            Protocol Breakdown
                          </h3>
                          <p className="text-[11px] text-[#6c6a62] dark:text-[#a2a096]">Share by total bytes</p>
                        </div>
                        <span className="rounded-full bg-[#eeece5] px-2.5 py-0.5 text-[10px] font-semibold text-[#52514a] dark:bg-white/10 dark:text-[#cfccc2]">
                          {(activeScan.protocolBreakdown || []).length} types
                        </span>
                      </div>

                      <div className="flex-1 space-y-3">
                        {(activeScan.protocolBreakdown || []).length === 0 ? (
                          <p className="py-6 text-center text-xs text-[#6c6a62] dark:text-[#a2a096]">
                            No protocol stats available.
                          </p>
                        ) : (
                          activeScan.protocolBreakdown.map((item) => {
                            const style = PROTO_STYLES[item.protocol] || DEFAULT_PROTO_STYLE;
                            return (
                              <div
                                key={item.protocol}
                                className="rounded-2xl border border-[#ece9e0] bg-[#faf9f5] p-3 dark:border-white/10 dark:bg-[#1e201b]"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2.5">
                                    <span
                                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tracking-tight ${style.orb}`}
                                    >
                                      {item.protocol.slice(0, 4)}
                                    </span>
                                    <div>
                                      <p className="text-xs font-semibold text-[#141412] dark:text-[#f4f2ec]">
                                        {item.protocol}
                                      </p>
                                      <p className="text-[11px] text-[#6c6a62] dark:text-[#a2a096]">
                                        {item.flows} flows &middot; {item.packets} pkts &middot;{" "}
                                        {formatBytes(item.bytes)}
                                      </p>
                                    </div>
                                  </div>
                                  <span className="font-mono text-xs font-semibold text-[#141412] dark:text-[#f4f2ec]">
                                    {item.sharePct}%
                                  </span>
                                </div>
                                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e5e2d9] dark:bg-white/10">
                                  <div
                                    className={`h-full rounded-full transition-all ${style.bar}`}
                                    style={{
                                      width: `${Math.min(100, Math.max(3, item.sharePct))}%`,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* DARK OBSIDIAN FEATURE BANNER ("Be part of the art community" inspired Signature Matches) */}
              {activeScan.status === "completed" && (
                <div
                  id="signatures"
                  className="relative scroll-mt-24 overflow-hidden rounded-[30px] border border-transparent bg-[#111210] p-7 text-white dark:border-white/10 dark:bg-[#171914] sm:p-9"
                >
                  {/* Glowing organic lime wave background */}
                  <svg
                    viewBox="0 0 900 320"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    preserveAspectRatio="xMidYMid slice"
                    aria-hidden="true"
                  >
                    <defs>
                      <radialGradient id="sig-glow" cx="84%" cy="55%" r="42%">
                        <stop offset="0%" stopColor="#d6f53b" stopOpacity="0.45" />
                        <stop offset="50%" stopColor="#94b518" stopOpacity="0.14" />
                        <stop offset="100%" stopColor="#111210" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                    <rect width="900" height="320" fill="url(#sig-glow)" />
                    <path
                      d="M420 275 C530 120, 680 280, 910 85"
                      fill="none"
                      stroke="#d6f53b"
                      strokeOpacity="0.35"
                      strokeWidth="1.4"
                    />
                    <path
                      d="M490 310 C610 90, 740 265, 920 140"
                      fill="none"
                      stroke="#ffffff"
                      strokeOpacity="0.14"
                      strokeWidth="1"
                    />
                    <ellipse
                      cx="745"
                      cy="170"
                      rx="145"
                      ry="65"
                      transform="rotate(-22 745 170)"
                      fill="none"
                      stroke="#d6f53b"
                      strokeOpacity="0.22"
                      strokeWidth="1.1"
                    />
                  </svg>

                  <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-5">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d6f53b]">
                        Signature Matches
                      </p>
                      <h3 className="text-3xl font-medium leading-[1.1] tracking-[-0.03em]">
                        Rules triggered{" "}
                        <span className="text-[#d6f53b]">across alerts</span>
                      </h3>
                      <p className="max-w-sm text-xs leading-relaxed text-white/65">
                        Total signature hits normalized from Java&apos;s deep payload inspection engine for this capture.
                      </p>
                      <button
                        type="button"
                        onClick={() => jumpToExplorer("alerts")}
                        className="inline-flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-4 pr-1.5 text-xs font-semibold text-[#141412] transition hover:bg-[#d6f53b]"
                      >
                        <span>Inspect Alerts</span>
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#141412] text-white">
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                      {(activeScan.signatureCounts || []).length === 0 ? (
                        <div className="col-span-full rounded-2xl border border-white/10 bg-white/5 p-6 text-center text-xs text-white/60">
                          No signatures triggered for this capture.
                        </div>
                      ) : (
                        activeScan.signatureCounts.map((sig) => (
                          <div
                            key={sig.rule}
                            className="rounded-2xl border border-white/12 bg-white/[0.06] p-4 backdrop-blur-sm"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-sm font-semibold text-[#d6f53b]">
                                {sig.rule}
                              </span>
                              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-white">
                                {sig.count} hits
                              </span>
                            </div>
                            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-[#d6f53b]"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    Math.max(5, (sig.count / maxSigCount) * 100)
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TRAFFIC EXPLORER ("Hot right now" clean white data section) */}
              {activeScan.status === "completed" && (
                <div
                  id="explorer"
                  ref={explorerRef}
                  className="scroll-mt-24 space-y-5"
                >
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7a776d] dark:text-[#8f8d83]">
                        Traffic Explorer
                      </p>
                      <h2 className="mt-1 text-[28px] font-medium leading-[1.12] tracking-[-0.03em] text-[#141412] dark:text-[#f4f2ec]">
                        Flows &amp; Alerts
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Segmented tabs */}
                      <div className="inline-flex rounded-full border border-[#e4e1d7] bg-white p-1 dark:border-white/10 dark:bg-[#171815]">
                        <button
                          type="button"
                          onClick={() => setActiveTab("flows")}
                          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                            activeTab === "flows"
                              ? "bg-[#141412] text-white dark:bg-[#f4f2ec] dark:text-[#141412]"
                              : "text-[#52514a] hover:text-[#141412] dark:text-[#a2a096] dark:hover:text-[#f4f2ec]"
                          }`}
                        >
                          Flows ({filteredFlows.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab("alerts")}
                          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                            activeTab === "alerts"
                              ? "bg-[#d6f53b] text-[#141412]"
                              : "text-[#52514a] hover:text-[#141412] dark:text-[#a2a096] dark:hover:text-[#f4f2ec]"
                          }`}
                        >
                          Alerts ({filteredAlerts.length})
                        </button>
                      </div>

                      <select
                        value={protocolFilter}
                        onChange={(e) => setProtocolFilter(e.target.value)}
                        aria-label="Filter by protocol"
                        className="rounded-full border border-[#e4e1d7] bg-white px-3.5 py-2 text-xs font-medium text-[#141412] focus:border-[#141412] focus:outline-none dark:border-white/15 dark:bg-[#171815] dark:text-[#f4f2ec] dark:focus:border-[#d6f53b]"
                      >
                        {availableProtocols.map((p) => (
                          <option key={p} value={p}>
                            {p === "ALL" ? "All protocols" : p}
                          </option>
                        ))}
                      </select>

                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7a776d] dark:text-[#8f8d83]" />
                        <input
                          type="text"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          placeholder="Filter IP, port, or rule..."
                          className="w-52 rounded-full border border-[#e4e1d7] bg-white py-2 pl-9 pr-4 text-xs text-[#141412] placeholder-[#8c897f] focus:border-[#141412] focus:outline-none dark:border-white/15 dark:bg-[#171815] dark:text-[#f4f2ec] dark:placeholder-[#77756c] dark:focus:border-[#d6f53b] sm:w-60"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-[28px] border border-[#e4e1d7] bg-white dark:border-white/10 dark:bg-[#171815]">
                    <div className="max-h-[460px] overflow-auto">
                      {activeTab === "flows" ? (
                        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                          <thead className="sticky top-0 z-10 border-b border-[#e4e1d7] bg-[#faf9f5] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7a776d] dark:border-white/10 dark:bg-[#1e201b] dark:text-[#9c998e]">
                            <tr>
                              <th className="px-6 py-3.5">Protocol</th>
                              <th className="px-4 py-3.5">Source</th>
                              <th className="px-4 py-3.5">Destination</th>
                              <th className="px-4 py-3.5 text-right">Packets</th>
                              <th className="px-6 py-3.5 text-right">Bytes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#efede6] font-mono dark:divide-white/5">
                            {filteredFlows.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="py-12 text-center font-sans text-sm text-[#6c6a62] dark:text-[#a2a096]"
                                >
                                  No flows match the current filter.
                                </td>
                              </tr>
                            ) : (
                              filteredFlows.map((flow, idx) => {
                                const style = PROTO_STYLES[flow.protocol] || DEFAULT_PROTO_STYLE;
                                return (
                                  <tr
                                    key={`${flow.srcIp}-${flow.srcPort}-${flow.dstIp}-${flow.dstPort}-${idx}`}
                                    className="transition hover:bg-[#f8f6f0] dark:hover:bg-white/[0.04]"
                                  >
                                    <td className="px-6 py-3">
                                      <span
                                        className={`inline-block rounded-full border px-2.5 py-0.5 font-sans text-[11px] font-semibold ${style.badge}`}
                                      >
                                        {flow.protocol}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-[#141412] dark:text-[#f0eee8]">
                                      {flow.srcIp}:{flow.srcPort}
                                    </td>
                                    <td className="px-4 py-3 text-[#141412] dark:text-[#f0eee8]">
                                      {flow.dstIp}:{flow.dstPort}
                                    </td>
                                    <td className="px-4 py-3 text-right text-[#52514a] dark:text-[#b0aea4]">
                                      {flow.packets}
                                    </td>
                                    <td className="px-6 py-3 text-right font-semibold text-[#141412] dark:text-[#d6f53b]">
                                      {formatBytes(flow.bytes)}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      ) : (
                        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                          <thead className="sticky top-0 z-10 border-b border-[#e4e1d7] bg-[#faf9f5] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7a776d] dark:border-white/10 dark:bg-[#1e201b] dark:text-[#9c998e]">
                            <tr>
                              <th className="px-6 py-3.5">Matched Rules</th>
                              <th className="px-4 py-3.5">Protocol</th>
                              <th className="px-4 py-3.5">Source</th>
                              <th className="px-6 py-3.5">Destination</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#efede6] font-mono dark:divide-white/5">
                            {filteredAlerts.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={4}
                                  className="py-12 text-center font-sans text-sm text-[#6c6a62] dark:text-[#a2a096]"
                                >
                                  No alerts match the current filter.
                                </td>
                              </tr>
                            ) : (
                              filteredAlerts.map((alert, idx) => {
                                const style = PROTO_STYLES[alert.protocol] || DEFAULT_PROTO_STYLE;
                                return (
                                  <tr
                                    key={`${alert.rule}-${alert.srcIp}-${idx}`}
                                    className="transition hover:bg-[#f8f6f0] dark:hover:bg-white/[0.04]"
                                  >
                                    <td className="px-6 py-3">
                                      <div className="flex flex-wrap gap-1.5">
                                        {alert.rule
                                          .split(",")
                                          .map((r) => r.trim())
                                          .filter(Boolean)
                                          .map((tag, tagIdx) => (
                                            <span
                                              key={`${tag}-${tagIdx}`}
                                              className="rounded-full border border-[#c2dd2e] bg-[#d6f53b]/45 px-2.5 py-0.5 text-[11px] font-semibold text-[#141412] dark:border-[#d6f53b]/45 dark:bg-[#d6f53b]/20 dark:text-[#e1fa5e]"
                                            >
                                              {tag}
                                            </span>
                                          ))}
                                      </div>
                                    </td>
                                    <td className="px-4 py-3">
                                      <span
                                        className={`inline-block rounded-full border px-2.5 py-0.5 font-sans text-[11px] font-semibold ${style.badge}`}
                                      >
                                        {alert.protocol}
                                      </span>
                                    </td>
                                    <td className="px-4 py-3 text-[#141412] dark:text-[#f0eee8]">
                                      {alert.srcIp}:{alert.srcPort}
                                    </td>
                                    <td className="px-6 py-3 text-[#141412] dark:text-[#f0eee8]">
                                      {alert.dstIp}:{alert.dstPort}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
        </>
        )}
      </main>

      {/* Matte Obsidian Footer matching reference */}
      <footer className="border-t border-transparent bg-[#111210] text-white dark:border-white/10 dark:bg-[#0b0c0a]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d6f53b] text-[#141412]">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            <span className="text-sm font-semibold tracking-tight">Java DPI Engine</span>
          </div>

          <p className="text-xs text-white/55">
            Java &middot; pcap4j &middot; Express &middot; MongoDB &middot; React &middot; Tailwind CSS
          </p>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1.5 pl-4 pr-1.5 text-xs text-white/90 transition hover:border-[#d6f53b]/60 hover:bg-white/10"
          >
            <span>Inspect a capture</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#141412]">
              <ArrowRight className="h-3 w-3" />
            </span>
          </button>
        </div>
      </footer>
    </div>
  );
}
