import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, RotateCcw, Search, Trash2, Zap } from 'lucide-react';
import {
  PipelineStage,
  ProxyConfig,
  SimAuthMode,
  SimProtocol,
  SimulatedLogEntry,
} from '../types';

interface SimulatorViewProps {
  config: ProxyConfig;
  logs: SimulatedLogEntry[];
  onAddLog: (entry: SimulatedLogEntry) => void;
  onClearLogs: () => void;
}

const SAMPLE_DESTINATIONS: Record<SimProtocol, Array<{ host: string; port: number; cmd: string; byte: string }>> = {
  HTTP: [
    { host: 'httpbin.org', port: 80, cmd: 'GET /ip', byte: '0x47 (G)' },
    { host: 'example.com', port: 80, cmd: 'GET /', byte: '0x47 (G)' },
    { host: 'api.github.com', port: 80, cmd: 'POST /events', byte: '0x50 (P)' },
  ],
  HTTPS: [
    { host: 'api.ipify.org', port: 443, cmd: 'CONNECT', byte: '0x43 (C)' },
    { host: 'github.com', port: 443, cmd: 'CONNECT', byte: '0x43 (C)' },
    { host: 'docs.python.org', port: 443, cmd: 'CONNECT', byte: '0x43 (C)' },
  ],
  SOCKS5: [
    { host: 'api.ipify.org', port: 443, cmd: 'CONNECT (domain)', byte: '0x05' },
    { host: '93.184.216.34', port: 443, cmd: 'CONNECT (IPv4)', byte: '0x05' },
    { host: 'check.torproject.org', port: 443, cmd: 'CONNECT (domain)', byte: '0x05' },
  ],
};

const STAGES: Array<{ id: Exclude<PipelineStage, 'idle'>; title: string; subtitle: string }> = [
  { id: 'ingress', title: '1. Client Ingress', subtitle: 'TCP accept' },
  { id: 'sniff', title: '2. First-Byte Peek', subtitle: '0x05 vs ASCII' },
  { id: 'auth', title: '3. Auth Gate', subtitle: 'compare_digest' },
  { id: 'select', title: '4. Round-Robin', subtitle: 'Next upstream' },
  { id: 'relay', title: '5. Async Relay', subtitle: 'Full-duplex pipe' },
  { id: 'logged', title: '6. Log Entry', subtitle: 'Timestamped row' },
];

function formatClockNow(): string {
  const now = new Date();
  return now.toTimeString().slice(0, 8);
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  config,
  logs,
  onAddLog,
  onClearLogs,
}) => {
  const enabledUpstreams = useMemo(
    () => config.upstreams.filter((u) => u.enabled),
    [config.upstreams]
  );

  const [protocol, setProtocol] = useState<SimProtocol>('HTTPS');
  const [destination, setDestination] = useState('api.ipify.org');
  const [authMode, setAuthMode] = useState<SimAuthMode>('auto');
  const [rrIndex, setRrIndex] = useState(0);
  const [activeStage, setActiveStage] = useState<PipelineStage>('idle');
  const [lastDecision, setLastDecision] = useState<string>(
    'Send a request below to watch how local_proxy.py classifies, authenticates, and routes it.'
  );
  const [lastErrorStage, setLastErrorStage] = useState<PipelineStage | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const [filterProtocol, setFilterProtocol] = useState<'ALL' | SimProtocol>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'OK' | 'REJECTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const rrRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    rrRef.current = rrIndex;
  }, [rrIndex]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const evaluatePacket = (
    reqProto: SimProtocol,
    reqHost: string,
    reqAuthMode: SimAuthMode,
    currentRr: number
  ): { entry: SimulatedLogEntry; nextRr: number; failStage: PipelineStage | null; summary: string } => {
    const samples = SAMPLE_DESTINATIONS[reqProto];
    const match = samples.find((s) => s.host === reqHost) || samples[0];
    const port = reqProto === 'HTTP' ? 80 : 443;
    const cleanHost = reqHost.trim() || match.host;
    const firstByteHex = match.byte;

    // 1. Auth decision
    const authRequired = config.authEnabled && Boolean(config.username) && Boolean(config.password);
    let authOutcome: 'OK' | 'SKIP' | 'FAIL' = 'SKIP';
    if (authRequired) {
      if (reqAuthMode === 'auto' || reqAuthMode === 'valid') {
        authOutcome = 'OK';
      } else {
        authOutcome = 'FAIL';
      }
    }

    const clientPort = 51000 + Math.floor(Math.random() * 12000);
    const baseId = `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (authOutcome === 'FAIL') {
      const status = reqProto === 'SOCKS5' ? '0x01' : '407';
      const statusText = reqProto === 'SOCKS5' ? 'SOCKS5 auth failed' : 'Proxy Auth Required';
      return {
        entry: {
          id: baseId,
          timestamp: formatClockNow(),
          client: `${config.host}:${clientPort}`,
          protocol: reqProto,
          methodOrCmd: match.cmd,
          destination: `${cleanHost}:${port}`,
          targetPort: port,
          firstByteHex,
          authOutcome: 'FAIL',
          route: 'auth-gate',
          upstreamIndex: null,
          status,
          statusText,
          latencyMs: 2 + Math.floor(Math.random() * 6),
          bytesTransferred: 184,
        },
        nextRr: currentRr,
        failStage: 'auth',
        summary: `First byte ${firstByteHex} detected ${reqProto}, then auth gate rejected (${reqAuthMode} credentials -> ${status}).`,
      };
    }

    // 2. Round-robin upstream selection
    let nextRr = currentRr;
    let route = 'direct';
    let upstreamIndex: number | null = null;
    if (enabledUpstreams.length > 0) {
      const idx = currentRr % enabledUpstreams.length;
      const chosen = enabledUpstreams[idx];
      upstreamIndex = idx;
      route = `${chosen.protocol}://${chosen.host}:${chosen.port}`;
      nextRr = (idx + 1) % enabledUpstreams.length;
    } else if (!config.fallbackToDirect) {
      return {
        entry: {
          id: baseId,
          timestamp: formatClockNow(),
          client: `${config.host}:${clientPort}`,
          protocol: reqProto,
          methodOrCmd: match.cmd,
          destination: `${cleanHost}:${port}`,
          targetPort: port,
          firstByteHex,
          authOutcome,
          route: 'blocked (no upstream)',
          upstreamIndex: null,
          status: '502',
          statusText: 'No upstream available',
          latencyMs: 4 + Math.floor(Math.random() * 8),
          bytesTransferred: 212,
        },
        nextRr: currentRr,
        failStage: 'select',
        summary: `No enabled upstream proxies and direct fallback is disabled -> returned 502 Bad Gateway.`,
      };
    }

    const latencyMs = enabledUpstreams.length > 0 ? 48 + Math.floor(Math.random() * 110) : 18 + Math.floor(Math.random() * 32);
    const bytesTransferred = 1400 + Math.floor(Math.random() * 18400);

    return {
      entry: {
        id: baseId,
        timestamp: formatClockNow(),
        client: `${config.host}:${clientPort}`,
        protocol: reqProto,
        methodOrCmd: match.cmd,
        destination: `${cleanHost}:${port}`,
        targetPort: port,
        firstByteHex,
        authOutcome,
        route,
        upstreamIndex,
        status: '200',
        statusText: reqProto === 'HTTPS' ? 'Tunnel established' : reqProto === 'SOCKS5' ? 'SOCKS5 connected' : 'Forwarded OK',
        latencyMs,
        bytesTransferred,
      },
      nextRr,
      failStage: null,
      summary: `Byte ${firstByteHex} -> ${reqProto} | Auth ${authOutcome} | Routed via ${route}${
        upstreamIndex !== null ? ` (slot #${upstreamIndex + 1})` : ' (real IP)'
      } -> 200 OK`,
    };
  };

  const runSingleSimulation = () => {
    if (isRunning) return;
    clearTimers();
    setIsRunning(true);
    setLastErrorStage(null);

    const { entry, nextRr, failStage, summary } = evaluatePacket(
      protocol,
      destination,
      authMode,
      rrRef.current
    );

    const stageOrder: PipelineStage[] = failStage
      ? ['ingress', 'sniff', ...(failStage === 'select' ? (['auth', 'select'] as PipelineStage[]) : ['auth' as PipelineStage]), 'logged']
      : ['ingress', 'sniff', 'auth', 'select', 'relay', 'logged'];

    stageOrder.forEach((stage, i) => {
      const id = window.setTimeout(() => {
        setActiveStage(stage);
        if (stage === failStage) {
          setLastErrorStage(failStage);
        }
        if (stage === 'logged') {
          setRrIndex(nextRr);
          rrRef.current = nextRr;
          onAddLog(entry);
          setLastDecision(summary);
          setIsRunning(false);
        }
      }, i * 160);
      timersRef.current.push(id);
    });
  };

  const runBurstSimulation = () => {
    if (isRunning) return;
    clearTimers();
    setIsRunning(true);
    setLastErrorStage(null);

    const sequence: Array<{ p: SimProtocol; d: string; a: SimAuthMode }> = [
      { p: 'HTTP', d: 'httpbin.org', a: 'valid' },
      { p: 'HTTPS', d: 'api.ipify.org', a: 'valid' },
      { p: 'SOCKS5', d: 'api.ipify.org', a: 'valid' },
      { p: 'HTTPS', d: 'github.com', a: 'missing' },
      { p: 'SOCKS5', d: '93.184.216.34', a: 'valid' },
      { p: 'HTTP', d: 'example.com', a: 'valid' },
    ];

    let cursor = rrRef.current;
    sequence.forEach((item, idx) => {
      const id = window.setTimeout(() => {
        const result = evaluatePacket(item.p, item.d, item.a, cursor);
        cursor = result.nextRr;
        setRrIndex(cursor);
        rrRef.current = cursor;
        setActiveStage(result.failStage || 'relay');
        setLastErrorStage(result.failStage);
        onAddLog(result.entry);
        setLastDecision(`Burst ${idx + 1}/6 — ${result.summary}`);
        if (idx === sequence.length - 1) {
          const doneId = window.setTimeout(() => {
            setActiveStage('logged');
            setIsRunning(false);
          }, 180);
          timersRef.current.push(doneId);
        }
      }, idx * 240);
      timersRef.current.push(id);
    });
  };

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((row) => {
      if (filterProtocol !== 'ALL' && row.protocol !== filterProtocol) return false;
      if (filterStatus === 'OK' && row.status !== '200') return false;
      if (filterStatus === 'REJECTED' && row.status === '200') return false;
      if (
        q &&
        !row.destination.toLowerCase().includes(q) &&
        !row.route.toLowerCase().includes(q) &&
        !row.protocol.toLowerCase().includes(q) &&
        !row.status.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, filterProtocol, filterStatus, searchQuery]);

  const activeStageIdx =
    activeStage === 'idle' ? -1 : STAGES.findIndex((s) => s.id === activeStage);

  const safeRrPointer =
    enabledUpstreams.length > 0 ? rrIndex % enabledUpstreams.length : 0;

  return (
    <div className="space-y-8 animate-fade-slide">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Live Traffic Flow Simulator
          </h1>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Interactive browser simulation of <span className="font-mono text-[#E2E8F0]">local_proxy.py</span> using your exact current bind, authentication, and upstream pool configuration. No real network traffic leaves this tab.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setRrIndex(0);
              rrRef.current = 0;
              setActiveStage('idle');
              setLastErrorStage(null);
              setLastDecision('Round-robin pointer reset to slot 01.');
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-2 text-xs font-medium text-[#94A3B8] hover:border-[#2B374A] hover:text-[#F1F5F9] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Pointer
          </button>
        </div>
      </div>

      {/* Pipeline visualization */}
      <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#F1F5F9]">Single-Port Request Pipeline</h2>
          <span className="font-mono text-xs text-[#94A3B8]">
            {config.host}:{config.port} · {config.authEnabled ? 'Auth On' : 'Auth Off'} · {enabledUpstreams.length} upstreams
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {STAGES.map((stage, idx) => {
            const isCurrent = activeStage === stage.id;
            const isPassed = activeStageIdx > idx && lastErrorStage === null;
            const isErrored = lastErrorStage === stage.id;

            let borderClass = 'border-[#1F2937] bg-[#090D14]';
            let titleClass = 'text-[#CBD5E1]';
            if (isErrored) {
              borderClass = 'border-[#EF4444] bg-[#EF4444]/10';
              titleClass = 'text-[#FCA5A5]';
            } else if (isCurrent) {
              borderClass = 'border-[#38BDF8] bg-[#38BDF8]/10';
              titleClass = 'text-[#F1F5F9]';
            } else if (isPassed) {
              borderClass = 'border-[#22C55E]/40 bg-[#22C55E]/5';
              titleClass = 'text-[#86EFAC]';
            }

            return (
              <div
                key={stage.id}
                className={`rounded-lg border px-3.5 py-3 transition-all duration-150 ${borderClass}`}
              >
                <div className={`text-xs font-medium whitespace-nowrap truncate ${titleClass}`}>
                  {stage.title}
                </div>
                <div className="mt-1 font-mono text-[11px] text-[#64748B] whitespace-nowrap truncate">
                  {stage.subtitle}
                </div>
              </div>
            );
          })}
        </div>

        {/* Decision readout */}
        <div className="rounded-lg border border-[#1F2937] bg-[#090D14] px-4 py-3 font-mono text-xs text-[#CBD5E1] leading-relaxed">
          {lastDecision}
        </div>
      </section>

      {/* Composer + Round-Robin Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-5">
          <h2 className="text-base font-semibold text-[#F1F5F9]">Send Simulated Request</h2>

          {/* Protocol segmented buttons */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#94A3B8]">Protocol</span>
            <div className="inline-flex rounded-lg border border-[#1F2937] bg-[#090D14] p-1 gap-1">
              {(['HTTP', 'HTTPS', 'SOCKS5'] as SimProtocol[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setProtocol(p);
                    setDestination(SAMPLE_DESTINATIONS[p][0].host);
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    protocol === p
                      ? 'bg-[#161F31] text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {p === 'HTTPS' ? 'HTTPS (CONNECT)' : p}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#94A3B8]">Destination host</span>
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                list="sim-dest-suggestions"
                className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
              />
              <datalist id="sim-dest-suggestions">
                {SAMPLE_DESTINATIONS[protocol].map((s) => (
                  <option key={s.host} value={s.host} />
                ))}
              </datalist>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#94A3B8]">Client credentials sent</span>
              <select
                value={authMode}
                onChange={(e) => setAuthMode(e.target.value as SimAuthMode)}
                className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
              >
                <option value="auto">Valid (matches config)</option>
                <option value="missing">Missing credentials (test 407)</option>
                <option value="invalid">Wrong password (test rejection)</option>
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={runSingleSimulation}
              disabled={isRunning}
              className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-medium text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Play className="h-4 w-4" />
              Send Request
            </button>
            <button
              type="button"
              onClick={runBurstSimulation}
              disabled={isRunning}
              className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#0E1420] px-4 py-2 text-sm font-medium text-[#F1F5F9] hover:border-[#38BDF8]/50 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Zap className="h-4 w-4 text-[#38BDF8]" />
              Run 6x Burst
            </button>
          </div>
        </section>

        {/* Round-Robin Queue Visualizer */}
        <section className="xl:col-span-5 rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#F1F5F9]">Round-Robin Queue</h2>
            <span className="font-mono text-xs text-[#94A3B8]">
              {enabledUpstreams.length > 0
                ? `Next: #${safeRrPointer + 1}`
                : config.fallbackToDirect
                ? 'Next: Direct'
                : 'Next: 502'}
            </span>
          </div>

          {enabledUpstreams.length === 0 ? (
            <div className="rounded-lg border border-[#1F2937] bg-[#090D14] px-4 py-6 text-center space-y-1.5">
              <div className="text-sm font-medium text-[#F59E0B]">
                {config.fallbackToDirect ? 'Routing directly (no upstreams)' : 'Pool empty — blocking requests'}
              </div>
              <p className="text-xs text-[#94A3B8]">
                Enable one or more upstreams in Builder to observe IP rotation.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[#1F2937] rounded-lg border border-[#1F2937] bg-[#090D14] overflow-hidden">
              {enabledUpstreams.map((up, idx) => {
                const isNext = idx === safeRrPointer;
                return (
                  <li
                    key={up.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3 text-xs transition-colors ${
                      isNext ? 'bg-[#38BDF8]/10' : ''
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-3">
                      <span
                        className={`font-mono ${
                          isNext ? 'text-[#38BDF8] font-semibold' : 'text-[#64748B]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-[#F1F5F9] truncate">{up.label}</div>
                        <div className="font-mono text-[#94A3B8] truncate">
                          {up.protocol}://{up.host}:{up.port}
                        </div>
                      </div>
                    </div>
                    {isNext && (
                      <span className="text-xs font-medium text-[#38BDF8] whitespace-nowrap shrink-0">
                        Next hop
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Connection Log Table */}
      <section className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between px-6 py-4 border-b border-[#1F2937]">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-base font-semibold text-[#F1F5F9]">Simulated Connection Log</h2>
            <span className="font-mono text-xs text-[#64748B]">{filteredLogs.length} entries</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter host or route"
                aria-label="Filter connection logs"
                className="w-44 rounded-lg border border-[#1F2937] bg-[#090D14] pl-8 pr-3 py-1.5 text-xs text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none"
              />
            </div>

            <select
              value={filterProtocol}
              onChange={(e) => setFilterProtocol(e.target.value as 'ALL' | SimProtocol)}
              aria-label="Filter by protocol"
              className="rounded-lg border border-[#1F2937] bg-[#090D14] px-2.5 py-1.5 text-xs text-[#E2E8F0] focus:border-[#38BDF8] focus:outline-none"
            >
              <option value="ALL">All protocols</option>
              <option value="HTTP">HTTP</option>
              <option value="HTTPS">HTTPS</option>
              <option value="SOCKS5">SOCKS5</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'ALL' | 'OK' | 'REJECTED')}
              aria-label="Filter by status"
              className="rounded-lg border border-[#1F2937] bg-[#090D14] px-2.5 py-1.5 text-xs text-[#E2E8F0] focus:border-[#38BDF8] focus:outline-none"
            >
              <option value="ALL">All statuses</option>
              <option value="OK">Allowed (200)</option>
              <option value="REJECTED">Rejected / Error</option>
            </select>

            <button
              type="button"
              onClick={onClearLogs}
              disabled={logs.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#090D14] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-[#F1F5F9] disabled:opacity-40 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-[#E2E8F0]">
              {logs.length === 0 ? 'No simulated connections yet' : 'No matching log entries'}
            </p>
            <p className="text-xs text-[#94A3B8]">
              {logs.length === 0
                ? 'Use Send Request or Run 6x Burst above to generate timestamped connection rows.'
                : 'Try adjusting your protocol, status, or text filter.'}
            </p>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterProtocol('ALL');
                  setFilterStatus('ALL');
                  setSearchQuery('');
                }}
                className="mt-2 rounded-lg border border-[#1F2937] bg-[#0E1420] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#38BDF8]/50 transition-colors"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F2937] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pl-6 pr-3">Time</th>
                  <th className="py-2.5 px-3">Protocol</th>
                  <th className="py-2.5 px-3">1st Byte</th>
                  <th className="py-2.5 px-3">Destination</th>
                  <th className="py-2.5 px-3">Route</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Time (ms)</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Bytes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937] text-xs font-mono">
                {filteredLogs.map((row) => {
                  const isOk = row.status === '200';
                  return (
                    <tr key={row.id} className="h-10 hover:bg-[#161F31]/60 transition-colors">
                      <td className="py-2 pl-6 pr-3 text-[#94A3B8] whitespace-nowrap">
                        {row.timestamp}
                      </td>
                      <td className="py-2 px-3 text-[#E2E8F0] whitespace-nowrap">{row.protocol}</td>
                      <td className="py-2 px-3 text-[#38BDF8] whitespace-nowrap">
                        {row.firstByteHex}
                      </td>
                      <td className="py-2 px-3 text-[#F1F5F9] max-w-[200px] truncate">
                        {row.destination}
                      </td>
                      <td className="py-2 px-3 text-[#94A3B8] max-w-[220px] truncate">
                        {row.route}
                      </td>
                      <td
                        className={`py-2 px-3 whitespace-nowrap font-medium ${
                          isOk ? 'text-[#22C55E]' : 'text-[#EF4444]'
                        }`}
                      >
                        {row.status} · {row.statusText}
                      </td>
                      <td className="py-2 px-3 text-right text-[#CBD5E1] whitespace-nowrap">
                        {row.latencyMs}
                      </td>
                      <td className="py-2 pl-3 pr-6 text-right text-[#94A3B8] whitespace-nowrap">
                        {row.bytesTransferred.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
