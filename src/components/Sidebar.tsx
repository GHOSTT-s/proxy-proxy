import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Activity,
  Code2,
  KeyRound,
  Lock,
  LogOut,
  Shield,
  SlidersHorizontal,
  TerminalSquare,
  Users,
  X,
} from 'lucide-react';
import { ActiveView, ProxyConfig, isLoopbackHost } from '../types';
import { QuietGateLogo } from './QuietGateLogo';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  config: ProxyConfig;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: User;
  canUnlockAdmin: boolean;
  isAdminUnlocked: boolean;
  onOpenAdminUnlock: () => void;
  onLockAdmin: () => void;
  onSignOut: () => void;
}

const BASE_NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'setup',
    label: 'Setup Kit',
    description: 'Windows, macOS & Linux',
    icon: TerminalSquare,
  },
  {
    id: 'builder',
    label: 'Builder',
    description: 'Host, auth & upstreams',
    icon: SlidersHorizontal,
  },
  {
    id: 'simulator',
    label: 'Traffic Simulator',
    description: 'Trace packet routing',
    icon: Activity,
  },
  {
    id: 'code',
    label: 'Generated Code',
    description: 'Python, JSON & README',
    icon: Code2,
  },
  {
    id: 'security',
    label: 'Security & Design',
    description: 'How it works & limits',
    icon: Shield,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  config,
  mobileOpen,
  onCloseMobile,
  user,
  canUnlockAdmin,
  isAdminUnlocked,
  onOpenAdminUnlock,
  onLockAdmin,
  onSignOut,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const enabledUpstreams = config.upstreams.filter((u) => u.enabled).length;
  const loopback = isLoopbackHost(config.host);
  const displayName = user.displayName || user.email?.split('@')[0] || 'User';
  const initials = displayName.slice(0, 2).toUpperCase();

  const navItems = isAdminUnlocked
    ? [
        {
          id: 'admin' as ActiveView,
          label: 'Users & Logins',
          description: 'Owner-only login log',
          icon: Users,
        },
        ...BASE_NAV_ITEMS,
      ]
    : BASE_NAV_ITEMS;

  const navContent = (
    <div className="flex h-full flex-col bg-[#0E1420] border-r border-[#1F2937]">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#1F2937] shrink-0">
        <QuietGateLogo />
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md text-[#94A3B8] hover:bg-[#161F31] hover:text-[#F1F5F9] transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Workspace views" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60 ${
                isActive
                  ? 'bg-[#161F31] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:bg-[#111827] hover:text-[#F1F5F9]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? 'text-[#38BDF8]' : 'text-[#64748B] group-hover:text-[#94A3B8]'
                }`}
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium leading-tight whitespace-nowrap truncate">
                  {item.label}
                </div>
                <div className="text-xs text-[#64748B] leading-tight mt-0.5 whitespace-nowrap truncate">
                  {item.description}
                </div>
              </div>
            </button>
          );
        })}

        {canUnlockAdmin && !isAdminUnlocked && (
          <div className="pt-3 mt-3 border-t border-[#1F2937]">
            <button
              type="button"
              onClick={() => {
                onOpenAdminUnlock();
                onCloseMobile();
              }}
              className="group flex w-full items-center gap-3 rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-2.5 text-left text-[#CBD5E1] hover:border-[#38BDF8]/60 hover:bg-[#161F31] hover:text-[#F1F5F9] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/60"
            >
              <KeyRound className="h-4 w-4 shrink-0 text-[#38BDF8]" />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium leading-tight whitespace-nowrap truncate">
                  Admin Access
                </div>
                <div className="text-xs text-[#64748B] leading-tight mt-0.5 whitespace-nowrap truncate">
                  Enter password to unlock
                </div>
              </div>
            </button>
          </div>
        )}
      </nav>

      {/* Quiet config summary */}
      <div className="border-t border-[#1F2937] px-5 py-4 space-y-2.5 text-xs shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#64748B]">Bind</span>
          <span className="font-mono text-[#E2E8F0] truncate">
            {config.host}:{config.port}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#64748B]">Exposure</span>
          <span className={loopback ? 'text-[#22C55E]' : 'text-[#F59E0B]'}>
            {loopback ? 'Localhost only' : 'Network exposed'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#64748B]">Auth</span>
          <span className={config.authEnabled ? 'text-[#E2E8F0]' : 'text-[#F59E0B]'}>
            {config.authEnabled ? 'Required' : 'Disabled'}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#64748B]">Upstreams</span>
          <span className="font-mono text-[#E2E8F0]">
            {enabledUpstreams} / {config.upstreams.length} active
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[#64748B]">Rotation</span>
          <span className="text-[#94A3B8]">Round-robin</span>
        </div>
      </div>

      {/* Signed-in account footer */}
      <div className="border-t border-[#1F2937] p-4 space-y-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          {user.photoURL && !imgFailed ? (
            <img
              src={user.photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-8 w-8 rounded-full border border-[#2B374A] object-cover shrink-0"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#2B374A] bg-[#161F31] text-xs font-semibold text-[#38BDF8] shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-medium text-[#F1F5F9] truncate">{displayName}</span>
              {isAdminUnlocked && (
                <span className="text-[10px] font-medium text-[#38BDF8] shrink-0">Admin</span>
              )}
            </div>
            <div className="text-[11px] text-[#64748B] truncate">{user.email}</div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {canUnlockAdmin && isAdminUnlocked && (
            <button
              type="button"
              onClick={() => {
                onLockAdmin();
                onCloseMobile();
              }}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#2B374A] bg-[#161F31] px-2.5 py-2 text-xs font-medium text-[#38BDF8] hover:border-[#38BDF8]/70 transition-colors whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" />
              Lock Admin
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onSignOut();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-2.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#EF4444]/50 hover:text-[#FCA5A5] transition-colors whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] h-full shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
};
