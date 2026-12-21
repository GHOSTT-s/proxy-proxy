import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  LogLevel,
  ProxyConfig,
  UpstreamProxy,
  isLoopbackHost,
  parseUpstreamUrl,
} from '../types';
import { buildCliCommand } from '../generators/pythonProxy';
import { copyToClipboard } from '../utils/clipboard';

interface BuilderViewProps {
  config: ProxyConfig;
  onChange: (next: ProxyConfig) => void;
  onResetDefaults: () => void;
  onNotify: (message: string) => void;
  onOpenCode: () => void;
  onOpenSimulator: () => void;
}

const LOG_LEVELS: LogLevel[] = ['DEBUG', 'INFO', 'WARNING', 'ERROR'];

export const BuilderView: React.FC<BuilderViewProps> = ({
  config,
  onChange,
  onResetDefaults,
  onNotify,
  onOpenCode,
  onOpenSimulator,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [copiedCli, setCopiedCli] = useState<'flags' | 'config' | null>(null);
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  const loopback = isLoopbackHost(config.host);
  const enabledCount = config.upstreams.filter((u) => u.enabled).length;
  const cliFlags = buildCliCommand(config, false);
  const cliConfig = buildCliCommand(config, true);

  const updateField = <K extends keyof ProxyConfig>(key: K, value: ProxyConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const handleCopyCli = async (kind: 'flags' | 'config') => {
    const ok = await copyToClipboard(kind === 'flags' ? cliFlags : cliConfig);
    if (ok) {
      setCopiedCli(kind);
      onNotify(kind === 'flags' ? 'Copied CLI command' : 'Copied config launch command');
      window.setTimeout(() => setCopiedCli(null), 1800);
    }
  };

  const handleAddUpstream = (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseUpstreamUrl(newUrl);
    if (!res.valid || !res.parsed) {
      setUrlError(res.error || 'Invalid upstream proxy URL.');
      return;
    }

    const label = newLabel.trim() || `${res.parsed.protocol.toUpperCase()} ${res.parsed.host}`;
    const entry: UpstreamProxy = {
      id: `up-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      enabled: true,
      ...res.parsed,
    };

    onChange({ ...config, upstreams: [...config.upstreams, entry] });
    setNewLabel('');
    setNewUrl('');
    setUrlError(null);
    onNotify(`Added upstream ${label}`);
  };

  const toggleUpstream = (id: string) => {
    onChange({
      ...config,
      upstreams: config.upstreams.map((u) =>
        u.id === id ? { ...u, enabled: !u.enabled } : u
      ),
    });
  };

  const removeUpstream = (id: string) => {
    onChange({
      ...config,
      upstreams: config.upstreams.filter((u) => u.id !== id),
    });
  };

  const moveUpstream = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= config.upstreams.length) return;
    const next = [...config.upstreams];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange({ ...config, upstreams: next });
  };

  const portInvalid = !Number.isFinite(config.port) || config.port < 1 || config.port > 65535;
  const authIncomplete = config.authEnabled && (!config.username.trim() || !config.password);

  return (
    <div className="space-y-8 animate-fade-slide">
      {/* Intro row */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Configure Your Local Proxy
          </h1>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Every change updates your generated <span className="font-mono text-[#E2E8F0]">local_proxy.py</span> script,{' '}
            <span className="font-mono text-[#E2E8F0]">{config.configFileName || 'proxy_config.json'}</span>, CLI launch command, and live traffic simulator in real time.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-[#94A3B8] hover:border-[#2B374A] hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={onOpenSimulator}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-[#F1F5F9] hover:border-[#38BDF8]/50 transition-colors whitespace-nowrap shrink-0"
          >
            Simulate Traffic
          </button>
        </div>
      </div>

      {/* Non-loopback safety warning */}
      {!loopback && (
        <div
          role="alert"
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B] mt-0.5 shrink-0" />
            <div className="text-sm text-[#FDE68A]">
              <span className="font-medium">Security warning:</span> Binding to{' '}
              <span className="font-mono">{config.host}</span> exposes this proxy beyond your computer. Use{' '}
              <span className="font-mono">127.0.0.1</span> for safe personal use.
            </div>
          </div>
          <button
            type="button"
            onClick={() => updateField('host', '127.0.0.1')}
            className="rounded-md bg-[#F59E0B]/20 px-3 py-1.5 text-xs font-medium text-[#FDE68A] hover:bg-[#F59E0B]/30 transition-colors whitespace-nowrap shrink-0"
          >
            Restore 127.0.0.1
          </button>
        </div>
      )}

      {/* Main 2-column grid: Listener/Auth + CLI/Runtime */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Listener & Authentication */}
        <section className="xl:col-span-7 rounded-xl border border-[#1F2937] bg-[#111827] divide-y divide-[#1F2937]">
          {/* Listener block */}
          <div className="p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F1F5F9]">Listener &amp; Protocol Detection</h2>
              <span className="text-xs text-[#94A3B8]">
                Single port · HTTP / HTTPS CONNECT / SOCKS5
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="sm:col-span-2 block space-y-1.5">
                <span className="text-xs font-medium text-[#94A3B8]">Bind host</span>
                <input
                  type="text"
                  value={config.host}
                  onChange={(e) => updateField('host', e.target.value)}
                  placeholder="127.0.0.1"
                  className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
                />
                <span className="block text-xs text-[#64748B]">
                  Keep <span className="font-mono">127.0.0.1</span> so only apps on this machine can connect.
                </span>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#94A3B8]">Port</span>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={Number.isFinite(config.port) ? config.port : ''}
                  onChange={(e) => updateField('port', Number.parseInt(e.target.value, 10) || 0)}
                  className={`w-full rounded-lg border bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] focus:outline-none focus:ring-1 ${
                    portInvalid
                      ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/40'
                      : 'border-[#1F2937] focus:border-[#38BDF8] focus:ring-[#38BDF8]/40'
                  }`}
                />
                {portInvalid ? (
                  <span className="block text-xs text-[#EF4444]">Range: 1–65535</span>
                ) : (
                  <span className="block text-xs text-[#64748B]">Common: 8080 or 1080</span>
                )}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#94A3B8]">Timeout (seconds)</span>
                <input
                  type="number"
                  min={3}
                  max={120}
                  value={config.timeoutSeconds}
                  onChange={(e) =>
                    updateField('timeoutSeconds', Math.max(3, Math.min(120, Number.parseInt(e.target.value, 10) || 15)))
                  }
                  className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#94A3B8]">Log level</span>
                <select
                  value={config.logLevel}
                  onChange={(e) => updateField('logLevel', e.target.value as LogLevel)}
                  className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
                >
                  {LOG_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-[#94A3B8]">Config filename</span>
                <input
                  type="text"
                  value={config.configFileName}
                  onChange={(e) => updateField('configFileName', e.target.value)}
                  placeholder="proxy_config.json"
                  className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
                />
              </label>
            </div>
          </div>

          {/* Auth block */}
          <div className="p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#F1F5F9]">Authentication</h2>
                <p className="text-xs text-[#94A3B8]">
                  Enforces HTTP Basic Proxy-Auth and SOCKS5 RFC 1929 with timing-safe comparison.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.authEnabled}
                onClick={() => updateField('authEnabled', !config.authEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 ${
                  config.authEnabled
                    ? 'border-[#38BDF8] bg-[#38BDF8]/25'
                    : 'border-[#2B374A] bg-[#090D14]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform ${
                    config.authEnabled
                      ? 'translate-x-5.5 bg-[#38BDF8]'
                      : 'translate-x-0.5 bg-[#64748B]'
                  }`}
                />
              </button>
            </div>

            {config.authEnabled ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#94A3B8]">Username</span>
                    <input
                      type="text"
                      value={config.username}
                      onChange={(e) => updateField('username', e.target.value)}
                      placeholder="admin"
                      autoComplete="off"
                      className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#94A3B8]">Password</span>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={config.password}
                        onChange={(e) => updateField('password', e.target.value)}
                        placeholder="mypass"
                        autoComplete="new-password"
                        className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] pl-3 pr-10 py-2 text-sm font-mono text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-[#64748B] hover:text-[#F1F5F9] transition-colors"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </label>
                </div>
                {authIncomplete ? (
                  <p className="text-xs text-[#F59E0B]">
                    Enter both a username and password so authentication stays active in the script.
                  </p>
                ) : (
                  <p className="text-xs text-[#64748B]">
                    Click &ldquo;Save to Account&rdquo; above to keep this configuration privately synced to your signed-in account.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[#F59E0B]">
                Auth is disabled. Any local process able to reach {config.host}:{config.port} can use this proxy.
              </p>
            )}
          </div>
        </section>

        {/* Right: Quick Launch Preview */}
        <section className="xl:col-span-5 rounded-xl border border-[#1F2937] bg-[#111827] divide-y divide-[#1F2937]">
          <div className="p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-[#F1F5F9]">Launch Commands</h2>
              <button
                type="button"
                onClick={onOpenCode}
                className="text-xs font-medium text-[#38BDF8] hover:text-[#7DD3FC] transition-colors whitespace-nowrap"
              >
                Inspect script
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Start with CLI flags</span>
                <button
                  type="button"
                  onClick={() => handleCopyCli('flags')}
                  className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
                >
                  {copiedCli === 'flags' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-[#1F2937] bg-[#090D14] px-3.5 py-3 text-xs font-mono text-[#E2E8F0] leading-relaxed">
                {cliFlags}
              </pre>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Start with JSON config file</span>
                <button
                  type="button"
                  onClick={() => handleCopyCli('config')}
                  className="inline-flex items-center gap-1.5 text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
                >
                  {copiedCli === 'config' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-[#1F2937] bg-[#090D14] px-3.5 py-3 text-xs font-mono text-[#E2E8F0] leading-relaxed">
                {cliConfig}
              </pre>
            </div>
          </div>

          {/* Direct fallback toggle & concise summary */}
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-medium text-[#F1F5F9]">Direct fallback when pool is empty</div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  When disabled, requests return <span className="font-mono text-[#E2E8F0]">502 Bad Gateway</span> instead of leaking your real IP.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={config.fallbackToDirect}
                onClick={() => updateField('fallbackToDirect', !config.fallbackToDirect)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 ${
                  config.fallbackToDirect
                    ? 'border-[#38BDF8] bg-[#38BDF8]/25'
                    : 'border-[#2B374A] bg-[#090D14]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full transition-transform ${
                    config.fallbackToDirect
                      ? 'translate-x-5.5 bg-[#38BDF8]'
                      : 'translate-x-0.5 bg-[#64748B]'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[#1F2937] pt-4">
              <div>
                <div className="text-xs text-[#64748B]">Extra installs</div>
                <div className="mt-1 font-mono text-sm font-medium text-[#F1F5F9]">None needed</div>
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Python min</div>
                <div className="mt-1 font-mono text-sm font-medium text-[#F1F5F9]">3.9+</div>
              </div>
              <div>
                <div className="text-xs text-[#64748B]">Active hops</div>
                <div className="mt-1 font-mono text-sm font-medium text-[#F1F5F9]">{enabledCount}</div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Upstream Proxy Pool (Round-Robin) */}
      <section className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-6 py-5 border-b border-[#1F2937]">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#F1F5F9]">Upstream Proxy Pool</h2>
            <p className="text-xs text-[#94A3B8]">
              Enabled entries rotate in strict round-robin order to mask your real IP across multiple exit servers. Replace sample IPs with real proxies you own or subscribe to.
            </p>
          </div>
          <span className="text-xs font-mono text-[#94A3B8] whitespace-nowrap shrink-0">
            {enabledCount} enabled · round-robin
          </span>
        </div>

        {/* Add upstream form */}
        <form
          onSubmit={handleAddUpstream}
          className="px-6 py-4 bg-[#0E1420] border-b border-[#1F2937] grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
        >
          <div className="md:col-span-3">
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Label (optional)"
              aria-label="Upstream label"
              className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-2 text-sm text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]/40"
            />
          </div>
          <div className="md:col-span-7 space-y-1">
            <input
              type="text"
              value={newUrl}
              onChange={(e) => {
                setNewUrl(e.target.value);
                if (urlError) setUrlError(null);
              }}
              placeholder="http://user:pass@203.0.113.10:3128  or  socks5://198.51.100.5:1080"
              aria-label="Upstream proxy URL"
              className={`w-full rounded-lg border bg-[#090D14] px-3 py-2 text-sm font-mono text-[#F1F5F9] placeholder-[#475569] focus:outline-none focus:ring-1 ${
                urlError
                  ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-[#EF4444]/40'
                  : 'border-[#1F2937] focus:border-[#38BDF8] focus:ring-[#38BDF8]/40'
              }`}
            />
            {urlError && <p className="text-xs text-[#EF4444]">{urlError}</p>}
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-medium text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Add Upstream
            </button>
          </div>
        </form>

        {/* Upstream table */}
        {config.upstreams.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <p className="text-sm font-medium text-[#E2E8F0]">No upstream proxies configured</p>
            <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
              {config.fallbackToDirect
                ? 'Traffic will connect directly using your real public IP address until you add an upstream proxy.'
                : 'Direct fallback is disabled, so incoming connections will return 502 Bad Gateway until an upstream is added.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F2937] text-xs font-medium text-[#64748B]">
                  <th className="py-2.5 pl-6 pr-3 w-12">Order</th>
                  <th className="py-2.5 px-3">Label</th>
                  <th className="py-2.5 px-3">Endpoint URL</th>
                  <th className="py-2.5 px-3">Protocol</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 pr-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937] text-sm">
                {config.upstreams.map((upstream, idx) => (
                  <tr
                    key={upstream.id}
                    className={`h-11 transition-colors hover:bg-[#161F31]/60 ${
                      upstream.enabled ? '' : 'opacity-60'
                    }`}
                  >
                    <td className="py-2 pl-6 pr-3 font-mono text-xs text-[#64748B]">
                      {String(idx + 1).padStart(2, '0')}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#F1F5F9] whitespace-nowrap">
                      {upstream.label}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-[#CBD5E1] max-w-xs truncate">
                      {upstream.url}
                      {upstream.hasAuth ? ' (auth)' : ''}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-[#94A3B8] uppercase">
                      {upstream.protocol}
                    </td>
                    <td className="py-2 px-3">
                      <button
                        type="button"
                        onClick={() => toggleUpstream(upstream.id)}
                        className={`text-xs font-medium transition-colors whitespace-nowrap ${
                          upstream.enabled
                            ? 'text-[#22C55E] hover:text-[#4ADE80]'
                            : 'text-[#64748B] hover:text-[#94A3B8]'
                        }`}
                      >
                        {upstream.enabled ? 'Enabled' : 'Paused'}
                      </button>
                    </td>
                    <td className="py-2 pl-3 pr-6">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => moveUpstream(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move ${upstream.label} up`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#94A3B8] hover:bg-[#1F2937] hover:text-[#F1F5F9] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveUpstream(idx, 1)}
                          disabled={idx === config.upstreams.length - 1}
                          aria-label={`Move ${upstream.label} down`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#94A3B8] hover:bg-[#1F2937] hover:text-[#F1F5F9] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeUpstream(upstream.id)}
                          aria-label={`Remove ${upstream.label}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#94A3B8] hover:bg-[#EF4444]/15 hover:text-[#EF4444] transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
