import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Download,
  Laptop,
  Loader2,
  Lock,
  Menu,
  Monitor,
  Play,
  Shield,
  Terminal,
  UserCheck,
  X,
} from 'lucide-react';
import { QuietGateLogo } from './QuietGateLogo';
import { SiteImage } from './site/SiteImage';
import { FeaturesPage } from './site/FeaturesPage';
import { DownloadsPage } from './site/DownloadsPage';
import { PrivacyPage } from './site/PrivacyPage';
import { FaqPage } from './site/FaqPage';

interface LoginWallProps {
  onSignIn: () => void;
  loading: boolean;
  error: string | null;
}

type SitePage = 'home' | 'features' | 'downloads' | 'privacy' | 'faq';

const NAV_LINKS: Array<{ id: SitePage; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'features', label: 'Features' },
  { id: 'downloads', label: 'Downloads' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'faq', label: 'FAQ' },
];

export const LoginWall: React.FC<LoginWallProps> = ({
  onSignIn,
  loading,
  error,
}) => {
  const [page, setPage] = useState<SitePage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigate = (nextPage: SitePage) => {
    setPage(nextPage);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9] flex flex-col">
      {/* Strict 3-zone top navigation bar */}
      <header className="sticky top-0 z-30 h-16 border-b border-[#1F2937] bg-[#0B0F17]/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-8 px-6 sm:px-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 rounded-md"
          >
            <QuietGateLogo />
          </button>

          <nav
            aria-label="Primary site navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_LINKS.map((link) => {
              const active = page === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigate(link.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#38BDF8] text-[#F1F5F9]'
                      : 'border-transparent text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#F1F5F9] transition-colors"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation panel */}
        {mobileMenuOpen && (
          <div className="md:hidden border-b border-[#1F2937] bg-[#0E1420] px-6 py-4 space-y-2 shadow-2xl">
            {NAV_LINKS.map((link) => {
              const active = page === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => navigate(link.id)}
                  className={`block w-full text-left rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#161F31] text-[#38BDF8]'
                      : 'text-[#CBD5E1] hover:bg-[#111827] hover:text-[#F1F5F9]'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignIn();
              }}
              disabled={loading}
              className="mt-2 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2.5 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors"
            >
              {loading ? 'Signing in...' : 'Continue with Google'}
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {error && (
          <div className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-6">
            <div
              role="alert"
              className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5] leading-relaxed"
            >
              {error}
            </div>
          </div>
        )}

        {page === 'features' && (
          <FeaturesPage onSignIn={onSignIn} onNavigate={navigate} loading={loading} />
        )}
        {page === 'downloads' && <DownloadsPage onSignIn={onSignIn} loading={loading} />}
        {page === 'privacy' && (
          <PrivacyPage onSignIn={onSignIn} onNavigate={navigate} loading={loading} />
        )}
        {page === 'faq' && (
          <FaqPage onSignIn={onSignIn} onNavigate={navigate} loading={loading} />
        )}

        {page === 'home' && (
          <div className="animate-fade-slide">
            {/* Hero Split */}
            <section className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-14 pb-16 lg:pt-20 lg:pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                  <p className="text-xs font-medium text-[#38BDF8]">
                    Personal local proxy for every desktop
                  </p>

                  <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight leading-[1.06] text-[#F1F5F9] [text-wrap:balance]">
                    One calm gateway. Every PC ready.
                  </h1>

                  <p className="text-base text-[#94A3B8] leading-relaxed max-w-xl">
                    QuietGate packages your personal HTTP, HTTPS, and SOCKS5 proxy into one portable setup folder designed for Windows, macOS, and Linux—no extra packages or clutter.
                  </p>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 pt-1">
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={loading}
                      className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#38BDF8] px-6 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Signing in...
                        </>
                      ) : (
                        <>
                          Continue with Google
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('downloads')}
                      className="inline-flex items-center justify-center rounded-lg border border-[#1F2937] bg-[#111827] px-5 py-3 text-sm font-medium text-[#E2E8F0] hover:border-[#2B374A] transition-colors whitespace-nowrap"
                    >
                      Explore Downloads
                    </button>
                  </div>

                  <p className="pt-1 text-xs text-[#64748B]">
                    Windows, macOS &amp; Linux · Zero extra installs · Private by default
                  </p>
                </div>

                <div className="lg:col-span-6 flex">
                  <SiteImage
                    src="/src/assets/images/local_proxy_hero_1797818047265.jpg"
                    alt="Sleek matte dark network gateway routing one connection smoothly"
                    fallbackLabel="QuietGate Gateway"
                    aspectClass="aspect-[16/10] lg:aspect-auto lg:h-full"
                  />
                </div>
              </div>

              {/* 4-column unboxed highlights strip */}
              <div className="mt-16 grid grid-cols-2 lg:grid-cols-4 border-t border-b border-[#1F2937] divide-y lg:divide-y-0 lg:divide-x divide-[#1F2937]">
                {[
                  { value: '1 Port', label: 'Handles HTTP, HTTPS & SOCKS5' },
                  { value: '3 Systems', label: 'Windows, macOS & Linux ready' },
                  { value: 'Zero', label: 'Extra downloads or installers' },
                  { value: 'Local', label: 'Locked to your device by default' },
                ].map((item) => (
                  <div key={item.value} className="px-2 py-6 lg:px-6 first:lg:pl-2">
                    <div className="font-mono text-2xl font-semibold tracking-tight text-[#F1F5F9] tabular-nums">
                      {item.value}
                    </div>
                    <div className="mt-1 text-xs text-[#94A3B8] leading-snug">
                      {item.label}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Asymmetric Bento Capabilities */}
            <section className="mx-auto max-w-[1200px] px-6 sm:px-8 py-14 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div className="max-w-xl space-y-2">
                  <p className="text-xs font-medium text-[#38BDF8]">Why QuietGate</p>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F5F9] [text-wrap:balance]">
                    Designed to be set up once and trusted everywhere
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('features')}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#38BDF8] hover:text-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
                >
                  See all features
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Marquee Card */}
                <div className="lg:col-span-7 rounded-2xl border border-[#1F2937] bg-[#111827] overflow-hidden flex flex-col">
                  <div className="p-6 sm:p-8 space-y-3 flex-1">
                    <h3 className="text-xl font-semibold text-[#F1F5F9]">
                      Portable folder for every desktop you own
                    </h3>
                    <p className="text-sm text-[#94A3B8] leading-relaxed max-w-lg">
                      Download one clean QuietGate folder containing launchers for Windows, macOS, and Linux plus a step-by-step installation guide. No messy installers left behind.
                    </p>
                    <div className="pt-2 flex flex-wrap items-center gap-5 text-xs text-[#CBD5E1]">
                      <span className="inline-flex items-center gap-2">
                        <Monitor className="h-4 w-4 text-[#38BDF8]" />
                        Windows
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <Laptop className="h-4 w-4 text-[#38BDF8]" />
                        macOS
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <Terminal className="h-4 w-4 text-[#38BDF8]" />
                        Linux
                      </span>
                    </div>
                  </div>
                  <div className="border-t border-[#1F2937]">
                    <SiteImage
                      src="/src/assets/images/quietgate_devices_setup_1797819861657.jpg"
                      alt="Minimalist desk showing desktop and laptop ready for QuietGate"
                      fallbackLabel="Cross-desktop setup"
                      aspectClass="aspect-[16/9] max-h-[260px]"
                    />
                  </div>
                </div>

                {/* Companion Column */}
                <div className="lg:col-span-5 flex flex-col gap-6">
                  <div className="flex-1 rounded-2xl border border-[#1F2937] bg-[#111827] p-6 sm:p-7 space-y-3">
                    <Shield className="h-5 w-5 text-[#22C55E]" />
                    <h3 className="text-lg font-semibold text-[#F1F5F9]">
                      Private local defaults
                    </h3>
                    <p className="text-sm text-[#94A3B8] leading-relaxed">
                      Accepts connections strictly from your own computer out of the box, with no HTTPS traffic decryption or root certificates.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('privacy')}
                      className="pt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] hover:text-[#7DD3FC] transition-colors"
                    >
                      Read privacy details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex-1 rounded-2xl border border-[#1F2937] bg-[#111827] p-6 sm:p-7 space-y-3">
                    <Lock className="h-5 w-5 text-[#38BDF8]" />
                    <h3 className="text-lg font-semibold text-[#F1F5F9]">
                      Optional password protection
                    </h3>
                    <p className="text-sm text-[#94A3B8] leading-relaxed">
                      Add your own username and password inside your workspace and save multiple named profiles directly to your account.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Clean 3-Step Launch Section */}
            <section className="mx-auto max-w-[1200px] px-6 sm:px-8 py-14">
              <div className="rounded-2xl border border-[#1F2937] bg-[#0E1420] p-6 sm:p-10 space-y-8">
                <div className="max-w-xl space-y-1.5">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
                    Up and running in three steps
                  </h2>
                  <p className="text-sm text-[#94A3B8]">
                    Go from sign-in to a working local setup in under a minute.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  {[
                    {
                      icon: UserCheck,
                      title: '01. Sign in with Google',
                      text: 'Open your QuietGate workspace and keep your preferred settings saved across computers.',
                    },
                    {
                      icon: Download,
                      title: '02. Download your folder',
                      text: 'Grab the QuietGate-Setup archive containing launchers for Windows, macOS, and Linux.',
                    },
                    {
                      icon: Play,
                      title: '03. Launch and connect',
                      text: 'Open the launcher for your system and copy the two connection values into your browser.',
                    },
                  ].map((step) => {
                    const Icon = step.icon;
                    return (
                      <div key={step.title} className="space-y-3">
                        <Icon className="h-5 w-5 text-[#38BDF8]" />
                        <h3 className="text-base font-semibold text-[#F1F5F9]">{step.title}</h3>
                        <p className="text-sm text-[#94A3B8] leading-relaxed">{step.text}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Bottom CTA */}
            <section className="mx-auto max-w-[1200px] px-6 sm:px-8 pt-6 pb-16">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 border-t border-[#1F2937] pt-12">
                <div className="space-y-1.5 max-w-xl">
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F1F5F9]">
                    Get QuietGate on your computer today
                  </h2>
                  <p className="text-sm text-[#94A3B8]">
                    No pricing plans, no complex installs—sign in and download whenever you need it.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#38BDF8] px-6 py-3 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                >
                  {loading ? 'Signing in...' : 'Continue with Google'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Structured Multi-Column Footer */}
      <footer className="border-t border-[#1F2937] bg-[#090D14]">
        <div className="mx-auto max-w-[1200px] px-6 sm:px-8 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            <div className="col-span-2 md:col-span-1 space-y-3">
              <QuietGateLogo />
              <p className="text-xs text-[#64748B] leading-relaxed max-w-[220px]">
                A clean, portable local proxy setup for Windows, macOS, and Linux.
              </p>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#CBD5E1]">Product</div>
              <ul className="space-y-2 text-xs text-[#94A3B8]">
                <li>
                  <button type="button" onClick={() => navigate('home')} className="hover:text-[#F1F5F9] transition-colors">
                    Home
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('features')} className="hover:text-[#F1F5F9] transition-colors">
                    Features
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('downloads')} className="hover:text-[#F1F5F9] transition-colors">
                    Downloads
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#CBD5E1]">Trust &amp; Help</div>
              <ul className="space-y-2 text-xs text-[#94A3B8]">
                <li>
                  <button type="button" onClick={() => navigate('privacy')} className="hover:text-[#F1F5F9] transition-colors">
                    Privacy &amp; Safety
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('faq')} className="hover:text-[#F1F5F9] transition-colors">
                    FAQ
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-semibold text-[#CBD5E1]">Account</div>
              <ul className="space-y-2 text-xs text-[#94A3B8]">
                <li>
                  <button type="button" onClick={onSignIn} disabled={loading} className="hover:text-[#F1F5F9] transition-colors">
                    Sign in with Google
                  </button>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#1F2937] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>© 2026 QuietGate</span>
            <span>Windows · macOS · Linux</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
