import React from 'react';
import { ArrowRight, EyeOff, Laptop, Lock, ShieldCheck } from 'lucide-react';
import { SiteImage } from './SiteImage';

interface PrivacyPageProps {
  onSignIn: () => void;
  onNavigate: (page: 'faq' | 'downloads') => void;
  loading: boolean;
}

export const PrivacyPage: React.FC<PrivacyPageProps> = ({
  onSignIn,
  onNavigate,
  loading,
}) => {
  return (
    <div className="animate-fade-slide">
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-14 pb-12 lg:pt-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-xs font-medium text-[#38BDF8]">Privacy &amp; Safety</p>
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#F1F5F9] [text-wrap:balance]">
              Built to stay local to your own computer
            </h1>
            <p className="text-base text-[#94A3B8] leading-relaxed">
              QuietGate starts locked strictly to your own device by default, never inspects encrypted web traffic, and gives you full control over when it runs and stops.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onSignIn}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {loading ? 'Signing in...' : 'Sign in to QuietGate'}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('faq')}
                className="rounded-lg border border-[#1F2937] bg-[#111827] px-5 py-2.5 text-sm font-medium text-[#E2E8F0] hover:border-[#2B374A] transition-colors whitespace-nowrap"
              >
                Read FAQ
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <SiteImage
              src="/src/assets/images/quietgate_privacy_vault_1797819861144.jpg"
              alt="Matte dark geometric shield representing local privacy protection"
              fallbackLabel="Private by default"
              aspectClass="aspect-[4/3] lg:aspect-auto lg:h-full"
            />
          </div>
        </div>
      </section>

      {/* Core Safeguards Grid */}
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              icon: Laptop,
              title: 'Local-only by default',
              body: 'Out of the box, QuietGate accepts connections only from the computer running it. Other devices on your Wi-Fi or public networks cannot connect unless you explicitly allow it.',
            },
            {
              icon: EyeOff,
              title: 'No HTTPS traffic inspection',
              body: 'Secure websites pass through encrypted from your browser directly to the destination. QuietGate does not install root certificates or read your encrypted pages.',
            },
            {
              icon: Lock,
              title: 'Optional password protection',
              body: 'Add a personal username and password in your workspace so only authorized apps on your computer can route traffic through QuietGate.',
            },
            {
              icon: ShieldCheck,
              title: 'Clear, instant shutdown',
              body: 'Closing the launcher window stops QuietGate immediately—there are no hidden background services or lingering startup agents left on your computer.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-[#1F2937] bg-[#111827] p-6 sm:p-7 space-y-3"
              >
                <Icon className="h-5 w-5 text-[#38BDF8]" />
                <h2 className="text-lg font-semibold text-[#F1F5F9]">{item.title}</h2>
                <p className="text-sm text-[#94A3B8] leading-relaxed">{item.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Good Habits Band */}
      <section className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-6 pb-16">
        <div className="rounded-2xl border border-[#1F2937] bg-[#0E1420] p-6 sm:p-8 space-y-5">
          <h2 className="text-xl font-semibold text-[#F1F5F9]">Simple habits for safe use</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-[#94A3B8] leading-relaxed">
            <p>
              <strong className="text-[#E2E8F0] font-medium block mb-1">Keep it private</strong>
              Avoid exposing your local proxy to public Wi-Fi networks or the open internet.
            </p>
            <p>
              <strong className="text-[#E2E8F0] font-medium block mb-1">Turn off system proxy when done</strong>
              Switch your Windows or macOS proxy setting back off after closing QuietGate.
            </p>
            <p>
              <strong className="text-[#E2E8F0] font-medium block mb-1">Use trusted upstreams</strong>
              Only add external proxy routes that you personally own or trust.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
