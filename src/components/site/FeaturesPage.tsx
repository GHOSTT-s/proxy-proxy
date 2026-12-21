import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { SiteImage } from './SiteImage';

interface FeaturesPageProps {
  onSignIn: () => void;
  onNavigate: (page: 'downloads' | 'privacy' | 'faq') => void;
  loading: boolean;
}

export const FeaturesPage: React.FC<FeaturesPageProps> = ({
  onSignIn,
  onNavigate,
  loading,
}) => {
  return (
    <div className="animate-fade-slide">
      {/* Page Hero */}
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-14 pb-12 lg:pt-20 space-y-6">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-medium text-[#38BDF8]">Features</p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#F1F5F9] [text-wrap:balance]">
            Calm, dependable routing built for everyday computers
          </h1>
          <p className="text-base text-[#94A3B8] leading-relaxed">
            QuietGate handles your HTTP, HTTPS, and SOCKS5 connections on one local address—without background bloat, cluttered dashboards, or extra software installs.
          </p>
        </div>

        <SiteImage
          src="/src/assets/images/quietgate_network_routes_1797819861984.jpg"
          alt="Balanced optical pathways converging through one central QuietGate hub"
          fallbackLabel="Single-port balanced routing"
          aspectClass="aspect-[16/9] max-h-[460px]"
        />
      </section>

      {/* Editorial Feature Chapters */}
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 py-14 space-y-12">
        {[
          {
            num: '01',
            title: 'One local address for every browser',
            body: 'Forget juggling separate ports for different apps. QuietGate automatically recognizes standard web, secure, and SOCKS5 traffic arriving on the same address so setup stays effortless.',
            points: [
              'Works with Chrome, Edge, Firefox, and system proxy menus',
              'Switch between direct and upstream routing anytime',
              'Copyable address and port ready inside your workspace',
            ],
          },
          {
            num: '02',
            title: 'Balanced rotation across your connections',
            body: 'When you connect multiple upstream routes, QuietGate spreads requests evenly in order—keeping browsing smooth and predictable across longer sessions.',
            points: [
              'Enable or pause any route with a single switch',
              'Reorder routes cleanly from your personal Builder page',
              'Falls back cleanly to your regular connection when paused',
            ],
          },
          {
            num: '03',
            title: 'Saved profiles that follow your account',
            body: 'Customize your settings once, sign in on another computer, and download a fresh QuietGate setup folder already tuned for that machine.',
            points: [
              'Save multiple named configurations for work or home',
              'Ready-to-run folders for Windows, macOS, and Linux',
              'Preview how traffic flows before launching on your PC',
            ],
          },
        ].map((item) => (
          <div
            key={item.num}
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 border-t border-[#1F2937] pt-10"
          >
            <div className="lg:col-span-5 space-y-2">
              <div className="font-mono text-xs text-[#38BDF8] tabular-nums">{item.num}</div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
                {item.title}
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-5">
              <p className="text-sm sm:text-base text-[#94A3B8] leading-relaxed">{item.body}</p>
              <ul className="space-y-2.5 text-sm text-[#CBD5E1]">
                {item.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <Check className="h-4 w-4 text-[#22C55E] shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </section>

      {/* Clean Comparison Strip */}
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 py-12">
        <div className="rounded-2xl border border-[#1F2937] bg-[#111827] overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-[#1F2937]">
            <h2 className="text-xl font-semibold text-[#F1F5F9]">At a glance</h2>
            <p className="text-sm text-[#94A3B8] mt-1">
              What you get in every QuietGate download.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#1F2937] text-xs font-medium text-[#64748B]">
                  <th className="py-3.5 pl-6 sm:pl-8 pr-4">Capability</th>
                  <th className="py-3.5 px-4">Support</th>
                  <th className="py-3.5 pl-4 pr-6 sm:pr-8">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937] text-[#CBD5E1]">
                {[
                  ['Desktop Systems', 'Windows, macOS, Linux', 'Dedicated starter inside one folder'],
                  ['Connections', 'HTTP, HTTPS, SOCKS5', 'All handled on a single local port'],
                  ['Password Lock', 'Optional', 'Protect local access with your own login'],
                  ['Extra Installers', 'None required', 'Runs cleanly with Python 3.9 or newer'],
                  ['Saved Settings', 'Included', 'Keep separate profiles in your account'],
                ].map(([cap, sup, note]) => (
                  <tr key={cap}>
                    <td className="py-4 pl-6 sm:pl-8 pr-4 font-medium text-[#F1F5F9] whitespace-nowrap">
                      {cap}
                    </td>
                    <td className="py-4 px-4 text-[#38BDF8] whitespace-nowrap">{sup}</td>
                    <td className="py-4 pl-4 pr-6 sm:pr-8 text-[#94A3B8]">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* CTA Band */}
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-6 pb-16">
        <div className="rounded-2xl border border-[#1F2937] bg-[#0E1420] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
              Ready to set up your computer?
            </h2>
            <p className="text-sm text-[#94A3B8]">
              Sign in with Google to configure your settings and grab the QuietGate setup folder.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('downloads')}
              className="rounded-lg border border-[#1F2937] bg-[#111827] px-5 py-2.5 text-sm font-medium text-[#E2E8F0] hover:border-[#2B374A] transition-colors whitespace-nowrap"
            >
              View Downloads
            </button>
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {loading ? 'Signing in...' : 'Get Started'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
