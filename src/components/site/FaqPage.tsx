import React, { useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';

interface FaqPageProps {
  onSignIn: () => void;
  onNavigate: (page: 'downloads' | 'privacy') => void;
  loading: boolean;
}

type FaqCategory = 'all' | 'setup' | 'privacy' | 'usage';

interface FaqItem {
  id: string;
  category: Exclude<FaqCategory, 'all'>;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'what-is',
    category: 'usage',
    question: 'What is QuietGate?',
    answer:
      'QuietGate is a clean, lightweight local proxy you run directly on your Windows, macOS, or Linux computer. It lets you manage your port, optional password protection, and upstream routing from one easy workspace.',
  },
  {
    id: 'free-cost',
    category: 'usage',
    question: 'Do I need to pay or subscribe to use QuietGate?',
    answer:
      'No. There are no pricing tiers or subscriptions required—simply sign in with Google to configure your settings and download the setup folder.',
  },
  {
    id: 'install-requirements',
    category: 'setup',
    question: 'What do I need installed on my PC?',
    answer:
      'You only need Python 3.9 or newer. QuietGate does not require installing any extra add-ons or third-party packages.',
  },
  {
    id: 'windows-start',
    category: 'setup',
    question: 'How do I start QuietGate on Windows?',
    answer:
      'Unzip the QuietGate-Setup folder, open it, and double-click the Windows launcher. Keep that window open while using QuietGate, and close it anytime to stop.',
  },
  {
    id: 'mac-linux',
    category: 'setup',
    question: 'Does it work on macOS and Linux too?',
    answer:
      'Yes. Every downloaded folder includes dedicated starters for Windows, macOS, and Linux, along with clear step-by-step instructions in the included guide.',
  },
  {
    id: 'https-reading',
    category: 'privacy',
    question: 'Does QuietGate decrypt or read my HTTPS websites?',
    answer:
      'No. Secure HTTPS connections pass through encrypted end-to-end between your browser and the destination site.',
  },
  {
    id: 'wifi-safety',
    category: 'privacy',
    question: 'Can other people on my Wi-Fi connect to my QuietGate?',
    answer:
      'By default, QuietGate only listens on your own computer (127.0.0.1), so other devices on the same network cannot access it.',
  },
  {
    id: 'ip-mask',
    category: 'usage',
    question: 'Will QuietGate change my public IP address automatically?',
    answer:
      'Running QuietGate alone routes traffic through your normal internet connection. To route through another IP address, add your own upstream proxy servers in the Builder page before downloading.',
  },
  {
    id: 'browser-offline',
    category: 'usage',
    question: 'Why does my browser say it cannot connect after I close QuietGate?',
    answer:
      'If you enabled manual proxy settings in Windows, macOS, or Firefox, remember to switch them off after closing the QuietGate window so normal browsing resumes.',
  },
];

const CATEGORIES: Array<{ id: FaqCategory; label: string }> = [
  { id: 'all', label: 'All questions' },
  { id: 'setup', label: 'Setup' },
  { id: 'usage', label: 'Using QuietGate' },
  { id: 'privacy', label: 'Privacy & Safety' },
];

export const FaqPage: React.FC<FaqPageProps> = ({ onSignIn, onNavigate, loading }) => {
  const [category, setCategory] = useState<FaqCategory>('all');
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);

  const visible =
    category === 'all' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.category === category);

  return (
    <div className="animate-fade-slide">
      <section className="mx-auto max-w-[960px] px-6 sm:px-8 pt-14 pb-16 lg:pt-20 space-y-10">
        <div className="space-y-4 max-w-2xl">
          <p className="text-xs font-medium text-[#38BDF8]">FAQ</p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#F1F5F9] [text-wrap:balance]">
            Common questions, plain answers
          </h1>
          <p className="text-base text-[#94A3B8] leading-relaxed">
            Everything you need to know about downloading, starting, and safely stopping QuietGate on your computer.
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#1F2937] bg-[#090D14] p-1 w-fit">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat.id
                  ? 'bg-[#161F31] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Accordion List */}
        <div className="divide-y divide-[#1F2937] border-t border-b border-[#1F2937]">
          {visible.map((item) => {
            const isOpen = openId === item.id;
            return (
              <div key={item.id} className="py-1">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? '' : item.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left text-base font-medium text-[#F1F5F9] hover:text-[#38BDF8] transition-colors"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-[#64748B] shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#38BDF8]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 pr-8 text-sm text-[#94A3B8] leading-relaxed">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Still Have Questions CTA */}
        <div className="rounded-2xl border border-[#1F2937] bg-[#111827] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#F1F5F9]">Ready to try it?</h2>
            <p className="text-sm text-[#94A3B8]">
              Sign in with Google to get your QuietGate setup folder and full installation guide.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('downloads')}
              className="rounded-lg border border-[#1F2937] bg-[#0E1420] px-4 py-2.5 text-sm font-medium text-[#CBD5E1] hover:text-[#F1F5F9] transition-colors whitespace-nowrap"
            >
              Downloads
            </button>
            <button
              type="button"
              onClick={onSignIn}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-5 py-2.5 text-sm font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {loading ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
