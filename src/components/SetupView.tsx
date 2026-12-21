import React, { useState } from 'react';
import { Check, Copy, Download, Globe, Laptop, Monitor, ShieldCheck, Terminal } from 'lucide-react';
import { ProxyConfig } from '../types';
import { SetupOs } from '../generators/installers';
import { copyToClipboard } from '../utils/clipboard';
import { downloadQuietGateZip, PACKAGE_ZIP_FILENAME } from '../utils/zipBundle';

interface SetupViewProps {
  config: ProxyConfig;
  onNotify: (message: string) => void;
  onTrackDownload?: (actionLabel: string) => void;
}

type BrowserTab = 'windows' | 'macos' | 'firefox' | 'chrome';

const CopyValueBox: React.FC<{
  label: string;
  value: string;
  onNotify: (message: string) => void;
}> = ({ label, value, onNotify }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      onNotify(`Copied ${label}`);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#1F2937] bg-[#090D14] px-4 py-3">
      <div className="min-w-0">
        <div className="text-[11px] font-medium text-[#64748B]">{label}</div>
        <div className="font-mono text-sm font-medium text-[#F1F5F9] truncate">{value}</div>
      </div>
      <button
        type="button"
        onClick={handleCopy}
        aria-label={`Copy ${label}`}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#38BDF8]/60 hover:text-[#F1F5F9] transition-colors shrink-0"
      >
        {copied ? (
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
  );
};

export const SetupView: React.FC<SetupViewProps> = ({
  config,
  onNotify,
  onTrackDownload,
}) => {
  const [selectedOs, setSelectedOs] = useState<SetupOs>('windows');
  const [browserTab, setBrowserTab] = useState<BrowserTab>('windows');
  const [zipping, setZipping] = useState(false);

  const host = config.host || '127.0.0.1';
  const port = String(config.port);

  const handleDownloadKit = async (os: SetupOs) => {
    if (zipping) return;
    setZipping(true);
    try {
      await downloadQuietGateZip(config);
      onNotify(`Downloaded ${PACKAGE_ZIP_FILENAME}`);
      onTrackDownload?.(`Downloaded ${PACKAGE_ZIP_FILENAME} (${os})`);
    } catch {
      onNotify('Could not prepare download');
    } finally {
      setZipping(false);
    }
  };

  const osOptions: Array<{
    id: SetupOs;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    steps: Array<{ title: string; detail: string }>;
  }> = [
    {
      id: 'windows',
      label: 'Windows',
      subtitle: 'Ready for Windows 10 & 11',
      icon: Monitor,
      steps: [
        {
          title: 'Unzip the folder',
          detail: 'Extract QuietGate-Setup to an easy spot like your Desktop or Documents.',
        },
        {
          title: 'Check Python',
          detail: 'Make sure Python 3.9 or newer is installed on your PC (with PATH enabled).',
        },
        {
          title: 'Open the Windows launcher',
          detail: 'Double-click the Windows starter inside the folder. Close its window anytime to stop.',
        },
      ],
    },
    {
      id: 'macos',
      label: 'macOS',
      subtitle: 'Intel & Apple Silicon',
      icon: Laptop,
      steps: [
        {
          title: 'Unzip the folder',
          detail: 'Double-click the downloaded file to unpack the QuietGate-Setup folder.',
        },
        {
          title: 'Allow the launcher once',
          detail: 'macOS may ask permission the first time you open it—follow the included guide if prompted.',
        },
        {
          title: 'Start QuietGate',
          detail: 'Double-click the macOS starter whenever you want to turn it on.',
        },
      ],
    },
    {
      id: 'linux',
      label: 'Linux',
      subtitle: 'Ubuntu, Fedora & more',
      icon: Terminal,
      steps: [
        {
          title: 'Unzip the folder',
          detail: 'Unpack QuietGate-Setup into your home folder or any folder you prefer.',
        },
        {
          title: 'Check Python',
          detail: 'Most Linux desktops already include Python 3.9 or newer out of the box.',
        },
        {
          title: 'Run the Linux starter',
          detail: 'Mark the starter as runnable once, then open it whenever you need QuietGate.',
        },
      ],
    },
  ];

  const activeOs = osOptions.find((o) => o.id === selectedOs) || osOptions[0];

  const browserGuides: Record<
    BrowserTab,
    { label: string; steps: string[] }
  > = {
    windows: {
      label: 'Windows Settings',
      steps: [
        'Open Settings → Network & Internet → Proxy.',
        'Next to "Use a proxy server", click Set up and turn it On.',
        'Paste the Address and Port shown above, then click Save.',
        'Turn the switch Off again when you close QuietGate.',
      ],
    },
    macos: {
      label: 'macOS Settings',
      steps: [
        'Open System Settings → Network and click your Wi-Fi or Ethernet connection.',
        'Click Details, then select Proxies from the sidebar.',
        'Turn on Web Proxy (and Secure Web Proxy) and paste the Address and Port above.',
        'Switch them Off again whenever you stop QuietGate.',
      ],
    },
    firefox: {
      label: 'Firefox',
      steps: [
        'Open Settings → General → Network Settings and click Settings.',
        'Select Manual proxy configuration.',
        'Enter the Address and Port above, and check "Also use this proxy for HTTPS".',
        'Click OK to save—only Firefox will use this connection.',
      ],
    },
    chrome: {
      label: 'Chrome & Edge',
      steps: [
        'Chrome and Edge follow your computer’s proxy settings automatically.',
        'Use the Windows Settings or macOS Settings tab to turn it on in one spot.',
        'If you turned on password protection, your browser will ask for it once.',
      ],
    },
  };

  const activeBrowser = browserGuides[browserTab];

  return (
    <div className="space-y-8 animate-fade-slide">
      {/* Clean Hero Header */}
      <div className="space-y-2 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight text-[#F1F5F9]">
          Get QuietGate on your computer
        </h1>
        <p className="text-sm text-[#94A3B8] leading-relaxed">
          Choose your system, download the ready-to-run folder, and launch it in seconds—no extra installs needed.
        </p>
      </div>

      {/* Download & OS Selection Card */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] p-6 sm:p-8 space-y-7">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {osOptions.map((opt) => {
            const Icon = opt.icon;
            const isSelected = selectedOs === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedOs(opt.id);
                  if (opt.id === 'windows' || opt.id === 'macos') {
                    setBrowserTab(opt.id);
                  }
                }}
                className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition-colors ${
                  isSelected
                    ? 'border-[#38BDF8] bg-[#161F31]'
                    : 'border-[#1F2937] bg-[#0E1420] hover:border-[#2B374A]'
                }`}
              >
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-lg border shrink-0 ${
                    isSelected
                      ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]'
                      : 'border-[#1F2937] bg-[#111827] text-[#64748B]'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#F1F5F9]">{opt.label}</div>
                  <div className="text-xs text-[#94A3B8] truncate">{opt.subtitle}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Clean 3-Step Visual Guide */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {activeOs.steps.map((step, idx) => (
            <div key={idx} className="space-y-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#161F31] border border-[#2B374A] font-mono text-xs font-semibold text-[#38BDF8] shrink-0">
                  {idx + 1}
                </span>
                <h3 className="text-sm font-semibold text-[#F1F5F9]">{step.title}</h3>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed pl-8.5">
                {step.detail}
              </p>
            </div>
          ))}
        </div>

        {/* Primary Download Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-t border-[#1F2937] pt-6">
          <div className="flex items-center gap-2.5 text-xs text-[#94A3B8]">
            <ShieldCheck className="h-4 w-4 text-[#22C55E] shrink-0" />
            <span>
              Includes Windows, macOS &amp; Linux launchers plus a full installation guide.
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleDownloadKit(selectedOs)}
            disabled={zipping}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-6 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            {zipping ? 'Preparing folder...' : `Download ${PACKAGE_ZIP_FILENAME}`}
          </button>
        </div>
      </section>

      {/* Clean Connection Guide */}
      <section className="rounded-2xl border border-[#1F2937] bg-[#111827] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Globe className="h-5 w-5 text-[#38BDF8]" />
            <div>
              <h2 className="text-base font-semibold text-[#F1F5F9]">Connect your browser</h2>
              <p className="text-xs text-[#94A3B8]">
                Once QuietGate is running, enter these two values in your device or browser settings.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <CopyValueBox label="Address" value={host} onNotify={onNotify} />
          <CopyValueBox label="Port" value={port} onNotify={onNotify} />
          {config.authEnabled && config.username && (
            <CopyValueBox label="Username" value={config.username} onNotify={onNotify} />
          )}
        </div>

        <div className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#1F2937] bg-[#090D14] p-1 w-fit">
            {(Object.keys(browserGuides) as BrowserTab[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setBrowserTab(key)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  browserTab === key
                    ? 'bg-[#161F31] text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {browserGuides[key].label}
              </button>
            ))}
          </div>

          <ol className="space-y-2.5 text-sm text-[#CBD5E1] list-decimal list-inside leading-relaxed">
            {activeBrowser.steps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
};
