import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, ShieldX, Activity, Pause, Play, X } from "lucide-react";
import { fetchMeshAlerts } from "./api.js";

function formatTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatBytes(bytes) {
  if (bytes === null || bytes === undefined || !Number.isFinite(Number(bytes))) return "—";
  const n = Number(bytes);
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(2)} KB`;
}

function shortenHash(hash) {
  if (!hash) return "—";
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 10)}…${hash.slice(-4)}`;
}

export default function MeshGuardView() {
  const [data, setData] = useState({ total: 0, blocked: 0, events: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadAlerts = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetchMeshAlerts();
      setData({
        total: Number(res.total || 0),
        blocked: Number(res.blocked || 0),
        events: Array.isArray(res.events) ? res.events : [],
      });
      setError("");
      setLastUpdated(new Date().toISOString());
    } catch (err) {
      setError(
        `Could not load mesh alerts (${err.message}). Make sure the Express server is running on port 5000.`
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetchMeshAlerts();
        if (!active) return;
        setData({
          total: Number(res.total || 0),
          blocked: Number(res.blocked || 0),
          events: Array.isArray(res.events) ? res.events : [],
        });
        setError("");
        setLastUpdated(new Date().toISOString());
      } catch (err) {
        if (!active) return;
        setError(
          `Could not load mesh alerts (${err.message}). Make sure the Express server is running on port 5000.`
        );
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const id = setInterval(() => {
      loadAlerts(false);
    }, 3000);
    return () => clearInterval(id);
  }, [autoRefresh, loadAlerts]);

  const allowedCount = Math.max(0, data.total - data.blocked);

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#e4e1d7] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52514a] dark:border-white/10 dark:bg-[#171815] dark:text-[#b2b0a6]">
            <span
              className={`h-2 w-2 rounded-full ${
                autoRefresh ? "animate-pulse bg-[#b8dc14] dark:bg-[#d6f53b]" : "bg-[#9c998e]"
              }`}
            />
            <span>Live Guard &middot; UPI_Without_Internet</span>
          </div>
          <h1 className="text-[38px] font-medium leading-[1.06] tracking-[-0.04em] text-[#141412] dark:text-[#f4f2ec] sm:text-[46px]">
            Mesh Guard
          </h1>
          <p className="max-w-xl text-sm text-[#6c6a62] dark:text-[#a2a096]">
            Pre-decryption inspection feed from <span className="font-mono text-[#141412] dark:text-[#d6f53b]">POST /api/mesh/inspect</span>.
            Showing latest 50 events{lastUpdated ? ` · Updated ${formatTime(lastUpdated)}` : ""}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            aria-pressed={autoRefresh}
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition ${
              autoRefresh
                ? "border-[#b7d61e] bg-[#d6f53b] text-[#141412] hover:bg-[#c8e928]"
                : "border-[#ddd9ce] bg-white text-[#52514a] hover:border-[#141412]/30 hover:text-[#141412] dark:border-white/15 dark:bg-[#171815] dark:text-[#b2b0a6] dark:hover:text-[#f4f2ec]"
            }`}
          >
            {autoRefresh ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{autoRefresh ? "Auto-refresh: ON (3s)" : "Auto-refresh: OFF"}</span>
          </button>

          <button
            type="button"
            onClick={() => loadAlerts(true)}
            className="inline-flex items-center gap-2 rounded-full border border-[#ddd9ce] bg-white px-4 py-2 text-xs font-semibold text-[#141412] transition hover:border-[#141412]/30 hover:bg-[#eeece5] dark:border-white/15 dark:bg-[#171815] dark:text-[#f4f2ec] dark:hover:border-white/30 dark:hover:bg-[#22241f]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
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

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[26px] border border-[#e4e1d7] bg-white p-6 dark:border-white/10 dark:bg-[#171815]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a776d] dark:text-[#8f8d83]">
              Total Inspected
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#eeece5] text-[#141412] dark:bg-white/10 dark:text-[#f4f2ec]">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-[#141412] dark:text-[#f4f2ec]">
            {data.total.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#6c6a62] dark:text-[#a2a096]">
            Envelopes checked since server start
          </p>
        </div>

        <div className="rounded-[26px] border border-[#b7d61e]/60 bg-white p-6 dark:border-[#d6f53b]/35 dark:bg-[#171815]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4e6100] dark:text-[#d6f53b]">
              Allowed
            </p>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9f5b2] text-[#283300] dark:bg-[#d6f53b]/20 dark:text-[#d6f53b]">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-[#141412] dark:text-[#f4f2ec]">
            {allowedCount.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#6c6a62] dark:text-[#a2a096]">
            Forwarded to settlement idempotency gate
          </p>
        </div>

        <div className="rounded-[26px] border border-[#e4e1d7] bg-white p-6 dark:border-white/10 dark:bg-[#171815]">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a776d] dark:text-[#8f8d83]">
              Blocked
            </p>
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                data.blocked > 0
                  ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                  : "bg-[#eeece5] text-[#52514a] dark:bg-white/10 dark:text-[#a2a096]"
              }`}
            >
              <ShieldX className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-4 text-4xl font-semibold tracking-[-0.03em] ${
              data.blocked > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-[#141412] dark:text-[#f4f2ec]"
            }`}
          >
            {data.blocked.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#6c6a62] dark:text-[#a2a096]">
            Rejected with HIGH-severity alert
          </p>
        </div>
      </div>

      {/* Inspection Events Table */}
      <div className="overflow-hidden rounded-[28px] border border-[#e4e1d7] bg-white dark:border-white/10 dark:bg-[#171815]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e1d7] px-6 py-4 dark:border-white/10">
          <h2 className="text-sm font-semibold text-[#141412] dark:text-[#f4f2ec]">
            Recent Inspections ({data.events.length})
          </h2>
          <span className="text-[11px] text-[#6c6a62] dark:text-[#a2a096]">
            Newest first &middot; In-memory ring (max 50)
          </span>
        </div>

        <div className="max-h-[520px] overflow-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-[#e4e1d7] bg-[#faf9f5] text-[11px] font-semibold uppercase tracking-[0.1em] text-[#7a776d] dark:border-white/10 dark:bg-[#1e201b] dark:text-[#9c998e]">
              <tr>
                <th className="px-6 py-3.5">Time</th>
                <th className="px-4 py-3.5">Source Device</th>
                <th className="px-4 py-3.5">Packet Hash</th>
                <th className="px-4 py-3.5 text-right">TTL</th>
                <th className="px-4 py-3.5 text-right">Size</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-6 py-3.5">Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede6] font-mono dark:divide-white/5">
              {loading && data.events.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-14 text-center font-sans text-sm text-[#6c6a62] dark:text-[#a2a096]"
                  >
                    Loading mesh inspection feed...
                  </td>
                </tr>
              ) : data.events.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-6 py-14 text-center font-sans text-sm text-[#6c6a62] dark:text-[#a2a096]"
                  >
                    No mesh packets inspected yet. Send a request to{" "}
                    <span className="font-mono text-[#141412] dark:text-[#d6f53b]">
                      POST /api/mesh/inspect
                    </span>{" "}
                    or run the Spring Boot pipeline to see live events here.
                  </td>
                </tr>
              ) : (
                data.events.map((ev, idx) => (
                  <tr
                    key={`${ev.checkedAt}-${ev.packetHash || "none"}-${idx}`}
                    className="transition hover:bg-[#f8f6f0] dark:hover:bg-white/[0.04]"
                  >
                    <td className="whitespace-nowrap px-6 py-3 text-[#52514a] dark:text-[#b0aea4]">
                      {formatTime(ev.checkedAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-sans font-medium text-[#141412] dark:text-[#f4f2ec]">
                      {ev.sourceDevice || "unknown"}
                    </td>
                    <td
                      className="whitespace-nowrap px-4 py-3 text-[#141412] dark:text-[#e6e4dc]"
                      title={ev.packetHash || "Missing packetHash"}
                    >
                      {shortenHash(ev.packetHash)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-[#52514a] dark:text-[#b0aea4]">
                      {ev.ttl ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-[#141412] dark:text-[#f0eee8]">
                      {formatBytes(ev.payloadBytes)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-sans text-[10px] font-semibold tracking-wide ${
                          ev.allowed
                            ? "border-[#b7d61e]/60 bg-[#d6f53b]/40 text-[#1d2600] dark:border-[#d6f53b]/40 dark:bg-[#d6f53b]/20 dark:text-[#e1fa5e]"
                            : "border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-200"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            ev.allowed ? "bg-[#5f7d00] dark:bg-[#d6f53b]" : "bg-rose-600 dark:bg-rose-400"
                          }`}
                        />
                        {ev.allowed ? "ALLOWED" : "BLOCKED"}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      {!Array.isArray(ev.alerts) || ev.alerts.length === 0 ? (
                        <span className="font-sans text-[11px] text-[#8f8d83]">Clean</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {ev.alerts.map((alert, aIdx) => {
                            const isHigh = alert.severity === "HIGH";
                            return (
                              <span
                                key={`${alert.code}-${aIdx}`}
                                title={alert.message || alert.code}
                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                                  isHigh
                                    ? "border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-200"
                                    : "border-[#c2dd2e] bg-[#d6f53b]/45 text-[#141412] dark:border-[#d6f53b]/45 dark:bg-[#d6f53b]/20 dark:text-[#e1fa5e]"
                                }`}
                              >
                                {alert.code}
                                {alert.count ? ` ×${alert.count}` : ""}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
