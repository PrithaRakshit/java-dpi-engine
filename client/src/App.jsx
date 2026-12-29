import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpDown,
  Database,
  FileJson,
  RefreshCw,
  Search,
  ShieldAlert,
  Upload,
} from 'lucide-react'

const PROTOCOL_STYLES = {
  TCP: {
    bar: 'bg-sky-500',
    badge: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  },
  UDP: {
    bar: 'bg-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  },
  IGMP: {
    bar: 'bg-amber-500',
    badge: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  },
  DEFAULT: {
    bar: 'bg-violet-500',
    badge: 'bg-violet-500/15 text-violet-300 ring-violet-500/30',
  },
}

function getProtocolStyle(protocol) {
  return PROTOCOL_STYLES[(protocol || '').toUpperCase()] || PROTOCOL_STYLES.DEFAULT
}

function formatBytes(bytes) {
  const num = Number(bytes) || 0
  if (num < 1024) return `${num} B`
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`
  return `${(num / (1024 * 1024)).toFixed(2)} MB`
}

function formatEndpoint(ip, port) {
  return port && Number(port) > 0 ? `${ip}:${port}` : ip || '—'
}

function formatTimestamp(ms) {
  if (!Number.isFinite(ms)) return { time: '—', date: '' }
  const d = new Date(ms)
  const time = d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
  const millis = String(d.getMilliseconds()).padStart(3, '0')
  const date = d.toLocaleDateString([], {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  })
  return { time: `${time}.${millis}`, date }
}

function validateReport(data) {
  if (typeof data !== 'object' || data === null) {
    throw new Error('JSON root must be an object.')
  }
  if (!Array.isArray(data.flows) || !Array.isArray(data.alerts)) {
    throw new Error('Expected "flows" and "alerts" arrays in report.json.')
  }
  return {
    packetsRead: Number(data.packetsRead) || 0,
    activeFlows: Number(data.activeFlows) || data.flows.length,
    evictedFlows: Number(data.evictedFlows) || 0,
    flows: data.flows,
    alerts: data.alerts,
  }
}

function KpiCard({ label, value, subtext, icon: Icon, accent }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            {label}
          </p>
          <p className="mt-2 text-3xl font-semibold tabular-nums text-slate-100">
            {value}
          </p>
          {subtext && <p className="mt-1 text-xs text-slate-400">{subtext}</p>}
        </div>
        <div className={`rounded-lg p-2.5 ring-1 ${accent}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [report, setReport] = useState(null)
  const [sourceName, setSourceName] = useState('public/report.json')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [activeTab, setActiveTab] = useState('flows')
  const [searchQuery, setSearchQuery] = useState('')
  const [protocolFilter, setProtocolFilter] = useState('ALL')
  const [signatureFilter, setSignatureFilter] = useState('ALL')
  const [sortConfig, setSortConfig] = useState({ key: 'packets', dir: 'desc' })

  const fileInputRef = useRef(null)

  async function loadDefaultReport() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/report.json', { cache: 'no-store' })
      if (!res.ok) {
        throw new Error(`Could not load /report.json (HTTP ${res.status}).`)
      }
      const raw = await res.json()
      setReport(validateReport(raw))
      setSourceName('public/report.json')
      setProtocolFilter('ALL')
      setSignatureFilter('ALL')
      setSearchQuery('')
    } catch (err) {
      setError(err.message || 'Failed to load default report.json.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDefaultReport()
  }, [])

  function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const reader = new FileReader()
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result))
        setReport(validateReport(parsed))
        setSourceName(file.name)
        setError('')
        setProtocolFilter('ALL')
        setSignatureFilter('ALL')
        setSearchQuery('')
      } catch (err) {
        setError(`Invalid file (${file.name}): ${err.message}`)
      }
    }
    reader.onerror = () => {
      setError(`Could not read ${file.name}.`)
    }
    reader.readAsText(file)
  }

  const totalBytes = useMemo(() => {
    if (!report) return 0
    return report.flows.reduce((sum, flow) => sum + (Number(flow.bytes) || 0), 0)
  }, [report])

  const protocolOptions = useMemo(() => {
    if (!report) return ['ALL']
    const set = new Set()
    for (const f of report.flows) if (f.protocol) set.add(f.protocol.toUpperCase())
    for (const a of report.alerts) if (a.protocol) set.add(a.protocol.toUpperCase())
    return ['ALL', ...Array.from(set).sort()]
  }, [report])

  const protocolStats = useMemo(() => {
    if (!report) return []
    const buckets = new Map()
    for (const flow of report.flows) {
      const proto = (flow.protocol || 'OTHER').toUpperCase()
      const current = buckets.get(proto) || {
        protocol: proto,
        packets: 0,
        bytes: 0,
        flows: 0,
      }
      current.packets += Number(flow.packets) || 0
      current.bytes += Number(flow.bytes) || 0
      current.flows += 1
      buckets.set(proto, current)
    }
    const list = Array.from(buckets.values()).sort((a, b) => b.packets - a.packets)
    const sumPackets = list.reduce((sum, item) => sum + item.packets, 0) || 1
    return list.map((item) => ({
      ...item,
      packetPct: (item.packets / sumPackets) * 100,
    }))
  }, [report])

  const signatureStats = useMemo(() => {
    if (!report) return []
    const counts = new Map()
    for (const alert of report.alerts) {
      const matches = Array.isArray(alert.matches) ? alert.matches : []
      for (const raw of matches) {
        const label = String(raw).trim() || String(raw)
        counts.set(label, (counts.get(label) || 0) + 1)
      }
    }
    return Array.from(counts.entries())
      .map(([signature, count]) => ({ signature, count }))
      .sort((a, b) => b.count - a.count)
  }, [report])

  const filteredFlows = useMemo(() => {
    if (!report) return []
    const q = searchQuery.trim().toLowerCase()
    const rows = report.flows.filter((flow) => {
      const proto = (flow.protocol || '').toUpperCase()
      if (protocolFilter !== 'ALL' && proto !== protocolFilter) return false
      if (!q) return true
      const haystack = [
        proto,
        flow.srcIp,
        flow.srcPort,
        flow.dstIp,
        flow.dstPort,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })

    const { key, dir } = sortConfig
    const factor = dir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => {
      if (key === 'packets' || key === 'bytes') {
        return ((Number(a[key]) || 0) - (Number(b[key]) || 0)) * factor
      }
      return String(a[key] || '').localeCompare(String(b[key] || '')) * factor
    })
  }, [report, searchQuery, protocolFilter, sortConfig])

  const filteredAlerts = useMemo(() => {
    if (!report) return []
    const q = searchQuery.trim().toLowerCase()
    return report.alerts.filter((alert) => {
      const proto = (alert.protocol || '').toUpperCase()
      if (protocolFilter !== 'ALL' && proto !== protocolFilter) return false
      const normalizedMatches = (Array.isArray(alert.matches) ? alert.matches : []).map(
        (m) => String(m).trim() || String(m),
      )
      if (signatureFilter !== 'ALL' && !normalizedMatches.includes(signatureFilter)) {
        return false
      }
      if (!q) return true
      const haystack = [
        proto,
        alert.srcIp,
        alert.srcPort,
        alert.dstIp,
        alert.dstPort,
        normalizedMatches.join(' '),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [report, searchQuery, protocolFilter, signatureFilter])

  function toggleSort(key) {
    setSortConfig((prev) => {
      if (prev.key === key) {
        return { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
      }
      return { key, dir: key === 'packets' || key === 'bytes' ? 'desc' : 'asc' }
    })
  }

  function handleSignatureClick(sig) {
    if (signatureFilter === sig) {
      setSignatureFilter('ALL')
    } else {
      setSignatureFilter(sig)
      setActiveTab('alerts')
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-slate-800 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Java DPI Engine Dashboard
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2 py-1 font-mono text-slate-300 ring-1 ring-slate-800">
                <FileJson className="h-3.5 w-3.5 text-sky-400" />
                {sourceName}
              </span>
              {report && (
                <span>
                  {formatBytes(totalBytes)} total across {report.flows.length} flows
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-sky-500 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Upload report.json
            </button>
            <button
              type="button"
              onClick={loadDefaultReport}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Reset
            </button>
          </div>
        </header>

        {/* Error banner */}
        {error && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-24 text-center text-sm text-slate-400">
            Loading report.json...
          </div>
        ) : !report ? (
          <div className="py-24 text-center text-sm text-slate-400">
            No report loaded. Confirm <code>client/public/report.json</code> exists or upload a file above.
          </div>
        ) : (
          <main className="mt-6 space-y-6">
            {/* KPI Cards */}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Packets Read"
                value={report.packetsRead.toLocaleString()}
                subtext={`${formatBytes(totalBytes)} captured`}
                icon={Activity}
                accent="bg-sky-500/15 text-sky-400 ring-sky-500/30"
              />
              <KpiCard
                label="Active Flows"
                value={report.activeFlows.toLocaleString()}
                subtext={`${protocolStats.length} protocols detected`}
                icon={Database}
                accent="bg-emerald-500/15 text-emerald-400 ring-emerald-500/30"
              />
              <KpiCard
                label="Signature Alerts"
                value={report.alerts.length.toLocaleString()}
                subtext={`${signatureStats.length} unique rule matches`}
                icon={ShieldAlert}
                accent="bg-rose-500/15 text-rose-400 ring-rose-500/30"
              />
              <KpiCard
                label="Evicted Flows"
                value={report.evictedFlows.toLocaleString()}
                subtext="Expired or capacity-evicted"
                icon={AlertTriangle}
                accent="bg-amber-500/15 text-amber-400 ring-amber-500/30"
              />
            </section>

            {/* Protocol Distribution + Signatures */}
            <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 lg:col-span-2">
                <h2 className="text-sm font-semibold text-slate-100">
                  Protocol Distribution (by Packets)
                </h2>
                <div className="mt-4 space-y-4">
                  {protocolStats.map((item) => {
                    const style = getProtocolStyle(item.protocol)
                    return (
                      <div key={item.protocol}>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono font-medium ring-1 ${style.badge}`}
                            >
                              {item.protocol}
                            </span>
                            <span className="text-slate-400">
                              {item.flows} {item.flows === 1 ? 'flow' : 'flows'}
                            </span>
                          </div>
                          <div className="tabular-nums text-slate-300">
                            {item.packets} pkts · {formatBytes(item.bytes)} ·{' '}
                            <span className="text-slate-400">
                              {item.packetPct.toFixed(1)}%
                            </span>
                          </div>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                            style={{ width: `${Math.max(item.packetPct, 1)}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-100">
                    Matched Signatures
                  </h2>
                  {signatureFilter !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setSignatureFilter('ALL')}
                      className="text-xs text-sky-400 hover:underline cursor-pointer"
                    >
                      Clear filter
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Click a signature to filter the Alerts table.
                </p>
                <div className="mt-4 space-y-2">
                  {signatureStats.length === 0 ? (
                    <p className="text-xs text-slate-500">No signature matches recorded.</p>
                  ) : (
                    signatureStats.map(({ signature, count }) => {
                      const active = signatureFilter === signature
                      return (
                        <button
                          key={signature}
                          type="button"
                          onClick={() => handleSignatureClick(signature)}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition ring-1 cursor-pointer ${
                            active
                              ? 'bg-rose-500/20 text-rose-200 ring-rose-500/50'
                              : 'bg-slate-800/60 text-slate-200 ring-slate-700/60 hover:bg-slate-800'
                          }`}
                        >
                          <span className="font-mono font-medium">{signature}</span>
                          <span className="rounded bg-slate-950/60 px-2 py-0.5 tabular-nums text-slate-300">
                            {count}
                          </span>
                        </button>
                      )
                    })
                  )}
                </div>
              </div>
            </section>

            {/* Tables Card */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/70">
              {/* Controls bar */}
              <div className="flex flex-col gap-3 border-b border-slate-800 p-4 md:flex-row md:items-center md:justify-between">
                <div className="inline-flex rounded-lg bg-slate-950 p-1 ring-1 ring-slate-800">
                  <button
                    type="button"
                    onClick={() => setActiveTab('flows')}
                    className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition cursor-pointer ${
                      activeTab === 'flows'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Flows ({filteredFlows.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('alerts')}
                    className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition cursor-pointer ${
                      activeTab === 'alerts'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Alerts ({filteredAlerts.length})
                  </button>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {protocolOptions.map((proto) => (
                      <button
                        key={proto}
                        type="button"
                        onClick={() => setProtocolFilter(proto)}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition ring-1 cursor-pointer ${
                          protocolFilter === proto
                            ? 'bg-sky-500/20 text-sky-300 ring-sky-500/40'
                            : 'bg-slate-950 text-slate-400 ring-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {proto}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search IP, port, signature..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none sm:w-60"
                    />
                  </div>
                </div>
              </div>

              {/* Active Flows Table */}
              {activeTab === 'flows' ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('protocol')}
                            className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                          >
                            Protocol <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('srcIp')}
                            className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                          >
                            Source <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="w-8 px-1 py-3" />
                        <th className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => toggleSort('dstIp')}
                            className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                          >
                            Destination <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleSort('packets')}
                            className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                          >
                            Packets <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => toggleSort('bytes')}
                            className="inline-flex items-center gap-1 hover:text-slate-200 cursor-pointer"
                          >
                            Bytes <ArrowUpDown className="h-3 w-3" />
                          </button>
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredFlows.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                            No flows match your current filters.
                          </td>
                        </tr>
                      ) : (
                        filteredFlows.map((flow, idx) => {
                          const style = getProtocolStyle(flow.protocol)
                          return (
                            <tr
                              key={`${flow.protocol}-${flow.srcIp}-${flow.srcPort}-${flow.dstIp}-${flow.dstPort}-${idx}`}
                              className="transition hover:bg-slate-800/40"
                            >
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded px-2 py-0.5 font-mono text-xs font-medium ring-1 ${style.badge}`}
                                >
                                  {flow.protocol}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-200">
                                {formatEndpoint(flow.srcIp, flow.srcPort)}
                              </td>
                              <td className="px-1 py-3 text-slate-600">
                                <ArrowRight className="h-3.5 w-3.5" />
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-200">
                                {formatEndpoint(flow.dstIp, flow.dstPort)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-200">
                                {flow.packets}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-300">
                                {formatBytes(flow.bytes)}
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* Alerts Table */
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[740px] text-left text-sm">
                    <thead className="border-b border-slate-800 bg-slate-950/60 text-xs uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Timestamp</th>
                        <th className="px-4 py-3">Protocol</th>
                        <th className="px-4 py-3">Source</th>
                        <th className="w-8 px-1 py-3" />
                        <th className="px-4 py-3">Destination</th>
                        <th className="px-4 py-3">Matches</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredAlerts.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                            No alerts match your current filters.
                          </td>
                        </tr>
                      ) : (
                        filteredAlerts.map((alert, idx) => {
                          const style = getProtocolStyle(alert.protocol)
                          const ts = formatTimestamp(Number(alert.timestampMs))
                          const matches = Array.isArray(alert.matches) ? alert.matches : []
                          return (
                            <tr
                              key={`${alert.timestampMs}-${alert.srcIp}-${alert.dstIp}-${idx}`}
                              className="transition hover:bg-slate-800/40"
                            >
                              <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-300">
                                <div>{ts.time}</div>
                                <div className="text-[11px] text-slate-500">{ts.date}</div>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded px-2 py-0.5 font-mono text-xs font-medium ring-1 ${style.badge}`}
                                >
                                  {alert.protocol}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-200">
                                {formatEndpoint(alert.srcIp, alert.srcPort)}
                              </td>
                              <td className="px-1 py-3 text-slate-600">
                                <ArrowRight className="h-3.5 w-3.5" />
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-200">
                                {formatEndpoint(alert.dstIp, alert.dstPort)}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1.5">
                                  {matches.map((m, mIdx) => (
                                    <span
                                      key={`${m}-${mIdx}`}
                                      className="rounded bg-rose-500/15 px-2 py-0.5 font-mono text-xs font-medium text-rose-300 ring-1 ring-rose-500/30"
                                    >
                                      {String(m).trim() || String(m)}
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </main>
        )}
      </div>
    </div>
  )
}