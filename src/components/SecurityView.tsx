import React from 'react';
import { AlertTriangle, Lock, Network, ShieldCheck } from 'lucide-react';

export const SecurityView: React.FC = () => {
  return (
    <div className="space-y-8 animate-fade-slide">
      <div className="space-y-1.5 max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
          How It Works &amp; Local Security Notes
        </h1>
        <p className="text-sm text-[#94A3B8] leading-relaxed">
          Understanding how a single-port proxy routes traffic—and what it can and cannot protect—helps you use it safely on a personal computer.
        </p>
      </div>

      {/* How it works flow */}
      <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-5">
        <h2 className="text-base font-semibold text-[#F1F5F9]">How Single-Port Detection Works</h2>

        <pre className="overflow-x-auto rounded-lg border border-[#1F2937] bg-[#090D14] p-4 text-xs font-mono text-[#CBD5E1] leading-relaxed">
{`Client (Browser / curl)
   │  TCP connect -> 127.0.0.1:8080
   ▼
First-Byte Inspector (asyncio.StreamReader.readexactly(1))
   ├── 0x05  ──────▶ SOCKS5 Handler (RFC 1928 + RFC 1929 Auth)
   └── ASCII ──────▶ HTTP / HTTPS CONNECT Handler (Basic Proxy-Auth)
                          │
                          ▼
               Round-Robin Upstream Selector
                 ├── Enabled upstream (http / https / socks5)
                 └── Direct socket (only if fallback_to_direct = true)
                          │
                          ▼
            Bidirectional Async Relay + Timestamped Log`}
        </pre>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 text-sm">
          <div className="space-y-1.5">
            <div className="font-medium text-[#F1F5F9]">Why one port works</div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Every SOCKS5 greeting begins with version byte <span className="font-mono text-[#38BDF8]">0x05</span>. Every HTTP/HTTPS proxy request begins with an ASCII method letter (<span className="font-mono text-[#38BDF8]">G</span>ET, <span className="font-mono text-[#38BDF8]">P</span>OST, <span className="font-mono text-[#38BDF8]">C</span>ONNECT), so the two protocols never collide.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="font-medium text-[#F1F5F9]">Zero external packages</div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Concurrency runs on Python&apos;s built-in <span className="font-mono text-[#E2E8F0]">asyncio</span> event loop, handling dozens of simultaneous browser tabs inside a single lightweight process.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="font-medium text-[#F1F5F9]">End-to-end TLS tunneling</div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              For HTTPS sites, the proxy only opens a raw TCP pipe via <span className="font-mono text-[#E2E8F0]">CONNECT</span>. TLS certificates and encrypted payloads stay untouched between your browser and the destination.
            </p>
          </div>
        </div>
      </section>

      {/* Security & Limitations Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
            <h2 className="text-base font-semibold text-[#F1F5F9]">Built-In Safety Practices</h2>
          </div>
          <ul className="space-y-3 text-sm text-[#CBD5E1] leading-relaxed">
            <li>
              <span className="font-medium text-[#F1F5F9]">Loopback-only default:</span> Binds strictly to <span className="font-mono">127.0.0.1</span> so external devices on your Wi-Fi or the internet cannot reach it.
            </li>
            <li>
              <span className="font-medium text-[#F1F5F9]">Constant-time auth checks:</span> Uses <span className="font-mono">hmac.compare_digest</span> for both HTTP Basic and SOCKS5 RFC 1929 password checks.
            </li>
            <li>
              <span className="font-medium text-[#F1F5F9]">Remote DNS on SOCKS5 upstreams:</span> Hostnames are passed to upstream SOCKS5 servers as domain frames (<span className="font-mono">ATYP=0x03</span>) rather than resolved locally first.
            </li>
            <li>
              <span className="font-medium text-[#F1F5F9]">Clean shutdown:</span> <span className="font-mono">Ctrl+C</span> cancels active relay coroutines and releases the listening port immediately.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
            <h2 className="text-base font-semibold text-[#F1F5F9]">Important Limitations</h2>
          </div>
          <ul className="space-y-3 text-sm text-[#CBD5E1] leading-relaxed">
            <li>
              <span className="font-medium text-[#F1F5F9]">Real IP masking requires an upstream:</span> Running locally with zero upstreams forwards traffic straight from your ISP IP address.
            </li>
            <li>
              <span className="font-medium text-[#F1F5F9]">No TLS interception:</span> It does not decrypt, inspect, or modify HTTPS content, and requires no custom root certificates.
            </li>
            <li>
              <span className="font-medium text-[#F1F5F9]">TCP only (no UDP ASSOCIATE):</span> SOCKS5 implements <span className="font-mono">CONNECT</span> for TCP traffic. QUIC/HTTP3 UDP packets and WebRTC traffic bypass standard TCP-only proxies.
            </li>
            <li>
              <span className="font-medium text-[#F1F5F9]">Plaintext HTTP keep-alive:</span> Standard HTTP requests are sent with <span className="font-mono">Connection: close</span> to keep forwarding simple and reliable.
            </li>
          </ul>
        </section>

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-[#F1F5F9]">Credential Protection Note</h2>
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            HTTP <span className="font-mono text-[#E2E8F0]">Proxy-Authorization: Basic</span> and SOCKS5 RFC 1929 send usernames and passwords unencrypted between client and proxy. That is safe on your own machine&apos;s loopback interface (<span className="font-mono text-[#E2E8F0]">127.0.0.1</span>), because traffic never leaves your OS kernel—but never bind this script to <span className="font-mono text-[#E2E8F0]">0.0.0.0</span> on a shared or public network.
          </p>
        </section>

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-3">
          <div className="flex items-center gap-2.5">
            <Network className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="text-base font-semibold text-[#F1F5F9]">DNS Leak &amp; Trust Advice</h2>
          </div>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            When using upstream proxies to mask your IP, prefer <span className="font-mono text-[#E2E8F0]">socks5h://</span> in <span className="font-mono text-[#E2E8F0]">curl</span> and enable &ldquo;Proxy DNS when using SOCKS v5&rdquo; in Firefox. Also only route traffic through upstream proxies you own or trust—an untrusted upstream can see destination hostnames and unencrypted HTTP traffic.
          </p>
        </section>
      </div>
    </div>
  );
};
