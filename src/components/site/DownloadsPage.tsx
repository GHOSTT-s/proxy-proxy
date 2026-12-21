import React, { useState } from 'react';
import { ArrowRight, Download, FolderArchive, Laptop, Monitor, Terminal } from 'lucide-react';
import { SiteImage } from './SiteImage';

interface DownloadsPageProps {
  onSignIn: () => void;
  loading: boolean;
}

type OsKey = 'windows' | 'macos' | 'linux';

const OS_DETAILS: Record<
  OsKey,
  {
    label: string;
    subtitle: string;
    requirement: string;
    icon: React.ComponentType<{ className?: string }>;
    steps: string[];
  }
> = {
  windows: {
    label: 'Windows',
    subtitle: 'Windows 10 & 11 (64-bit)',
    requirement: 'Python 3.9 or newer (with PATH enabled)',
    icon: Monitor,
    steps: [
      'Sign in and download your QuietGate-Setup folder.',
      'Right-click the archive and select Extract All to your Desktop.',
      'Double-click the Windows starter inside the folder to launch.',
    ],
  },
  macos: {
    label: 'macOS',
    subtitle: 'Apple Silicon & Intel Macs',
    requirement: 'macOS 12+ with Python 3.9 or newer',
    icon: Laptop,
    steps: [
      'Sign in and download your QuietGate-Setup folder.',
      'Double-click the archive in Finder to unpack it.',
      'Open the macOS starter following the included installation guide.',
    ],
  },
  linux: {
    label: 'Linux',
    subtitle: 'Ubuntu, Debian, Fedora & Arch',
    requirement: 'Python 3.9 or newer (usually preinstalled)',
    icon: Terminal,
    steps: [
      'Sign in and download your QuietGate-Setup folder.',
      'Unpack the folder anywhere in your home directory.',
      'Mark the Linux starter executable once, then run it anytime.',
    ],
  },
};

export const DownloadsPage: React.FC<DownloadsPageProps> = ({ onSignIn, loading }) => {
  const [selectedOs, setSelectedOs] = useState<OsKey>('windows');
  const active = OS_DETAILS[selectedOs];

  return (
    <div className="animate-fade-slide">
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-14 pb-12 lg:pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-xs font-medium text-[#38BDF8]">Downloads</p>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#F1F5F9] [text-wrap:balance]">
              One folder. Every desktop ready.
            </h1>
            <p className="text-base text-[#94A3B8] leading-relaxed">
              Every QuietGate download bundles Windows, macOS, and Linux starters together with a clear step-by-step installation guide—ready to unzip and run on any PC.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-6 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                {loading ? 'Signing in...' : 'Sign in to Download'}
              </button>
            </div>
            <p className="text-xs text-[#64748B]">
              Free to set up · Portable folder · No extra packages needed
            </p>
          </div>

          <div className="lg:col-span-6 flex">
            <SiteImage
              src="/src/assets/images/quietgate_devices_setup_1797819861657.jpg"
              alt="Clean minimalist dark desk with laptop and desktop display running QuietGate"
              fallbackLabel="QuietGate for Windows, macOS & Linux"
              aspectClass="aspect-[16/9] lg:aspect-auto lg:h-full"
            />
          </div>
        </div>
      </section>

      {/* OS Guide Switcher */}
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 py-12 space-y-8">
        <div className="rounded-2xl border border-[#1F2937] bg-[#111827] p-6 sm:p-8 space-y-7">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-[#F1F5F9]">Choose your computer</h2>
              <p className="text-sm text-[#94A3B8]">
                Preview requirements and setup steps before signing in.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-[#1F2937] bg-[#090D14] p-1 w-fit">
              {(Object.keys(OS_DETAILS) as OsKey[]).map((key) => {
                const Icon = OS_DETAILS[key].icon;
                const isSelected = selectedOs === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedOs(key)}
                    className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#161F31] text-[#F1F5F9]'
                        : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {OS_DETAILS[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#1F2937] pt-6">
            {active.steps.map((text, idx) => (
              <div key={idx} className="space-y-2">
                <span className="font-mono text-xs font-semibold text-[#38BDF8] tabular-nums">
                  Step {idx + 1}
                </span>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">{text}</p>
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-[#1F2937] pt-5 text-xs text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[#E2E8F0] font-medium">{active.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span>{active.requirement}</span>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="inline-flex items-center gap-1.5 font-medium text-[#38BDF8] hover:text-[#7DD3FC] transition-colors whitespace-nowrap"
            >
              Get QuietGate-Setup.zip
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* What's Inside */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
          <div className="lg:col-span-5 space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-[#38BDF8]">
              <FolderArchive className="h-4 w-4" />
              Inside the download
            </div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
              Everything packed neatly in one place
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              Move the folder between computers or keep a copy on a USB drive—nothing is installed deep inside your system.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-[#1F2937] border-t border-b border-[#1F2937]">
            {[
              ['Ready-to-run program', 'Self-contained QuietGate local proxy with safe defaults.'],
              ['Your personal settings', 'Customized port, login protection, and upstream preferences.'],
              ['Windows, macOS & Linux starters', 'Pick the launcher matching the computer you are on.'],
              ['Installation guide (README)', 'Plain step-by-step instructions for setup and browser menus.'],
            ].map(([title, desc]) => (
              <div key={title} className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-6">
                <span className="text-sm font-medium text-[#F1F5F9] whitespace-nowrap">{title}</span>
                <span className="text-sm text-[#94A3B8] sm:text-right">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="pb-12" />
    </div>
  );
};
