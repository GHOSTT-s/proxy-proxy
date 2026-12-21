import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Loader2,
  Lock,
  LogIn,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  DirectoryUserRecord,
  listAllDirectoryUsers,
  listRecentLoginEvents,
  LoginEventRecord,
  subscribeDirectoryUsers,
  subscribeLoginEvents,
} from '../services/userDirectory';
import { downloadTextFile } from '../utils/clipboard';

interface AdminViewProps {
  onNotify: (message: string) => void;
  onLock: () => void;
}

type AdminTab = 'logins' | 'users';

function formatDateTime(ms: number | null): string {
  if (!ms) return '—';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function isSameLocalDay(ms: number | null): boolean {
  if (!ms) return false;
  const d = new Date(ms);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function UserAvatar({ name, photoUrl }: { name: string; photoUrl: string }) {
  const [failed, setFailed] = useState(false);
  if (photoUrl && !failed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-7 w-7 rounded-full border border-[#2B374A] object-cover shrink-0"
      />
    );
  }
  return (
    <div className="flex h-7 w-7 items-center justify-center rounded-full border border-[#2B374A] bg-[#161F31] text-[10px] font-semibold text-[#38BDF8] shrink-0">
      {name.slice(0, 2).toUpperCase()}
    </div>
  );
}

export const AdminView: React.FC<AdminViewProps> = ({ onNotify, onLock }) => {
  const [tab, setTab] = useState<AdminTab>('logins');
  const [users, setUsers] = useState<DirectoryUserRecord[]>([]);
  const [events, setEvents] = useState<LoginEventRecord[]>([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Live bounded subscriptions so every new login enters this page immediately
  useEffect(() => {
    const unsubUsers = subscribeDirectoryUsers(
      (data) => {
        setUsers(data);
        setUsersLoaded(true);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setUsersLoaded(true);
      }
    );

    const unsubEvents = subscribeLoginEvents(
      (data) => {
        setEvents(data);
        setEventsLoaded(true);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setEventsLoaded(true);
      }
    );

    return () => {
      unsubUsers();
      unsubEvents();
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setError(null);
    try {
      const [latestUsers, latestEvents] = await Promise.all([
        listAllDirectoryUsers(),
        listRecentLoginEvents(),
      ]);
      setUsers(latestUsers);
      setEvents(latestEvents);
      setUsersLoaded(true);
      setEventsLoaded(true);
      onNotify('Refreshed login records');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh login records.');
    } finally {
      setRefreshing(false);
    }
  }, [onNotify]);

  const queryLower = searchQuery.trim().toLowerCase();

  const filteredEvents = useMemo(() => {
    if (!queryLower) return events;
    return events.filter(
      (e) =>
        e.displayName.toLowerCase().includes(queryLower) ||
        e.email.toLowerCase().includes(queryLower) ||
        e.detail.toLowerCase().includes(queryLower) ||
        e.eventType.toLowerCase().includes(queryLower)
    );
  }, [events, queryLower]);

  const filteredUsers = useMemo(() => {
    if (!queryLower) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(queryLower) ||
        u.email.toLowerCase().includes(queryLower) ||
        u.lastAction.toLowerCase().includes(queryLower)
    );
  }, [users, queryLower]);

  const metrics = useMemo(() => {
    const totalUsers = users.length;
    const loginsToday = events.filter(
      (e) => e.eventType === 'sign_in' && isSameLocalDay(e.createdAtMs)
    ).length;
    const totalSignIns = users.reduce((sum, u) => sum + u.signInCount, 0);
    const totalDownloads = users.reduce((sum, u) => sum + u.downloadCount, 0);
    return { totalUsers, loginsToday, totalDownloads, totalSignIns };
  }, [users, events]);

  const handleExportCsv = () => {
    const escapeCsv = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;

    if (tab === 'logins') {
      const header = ['Name', 'Email', 'Event', 'Detail', 'Time'];
      const rows = events.map((e) =>
        [
          e.displayName,
          e.email,
          e.eventType === 'sign_in' ? 'Sign-In' : 'Download',
          e.detail,
          formatDateTime(e.createdAtMs),
        ]
          .map(escapeCsv)
          .join(',')
      );
      downloadTextFile('quietgate_all_logins.csv', [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
      onNotify('Exported quietgate_all_logins.csv');
      return;
    }

    const header = ['Name', 'Email', 'Sign-Ins', 'Downloads', 'Last Action', 'First Seen', 'Last Active'];
    const rows = users.map((u) =>
      [
        u.displayName,
        u.email,
        u.signInCount,
        u.downloadCount,
        u.lastAction,
        formatDateTime(u.firstSeenAtMs),
        formatDateTime(u.lastSeenAtMs),
      ]
        .map(escapeCsv)
        .join(',')
    );
    downloadTextFile('quietgate_users.csv', [header.join(','), ...rows].join('\n'), 'text/csv;charset=utf-8');
    onNotify('Exported quietgate_users.csv');
  };

  const loading = tab === 'logins' ? !eventsLoaded : !usersLoaded;
  const exportDisabled = tab === 'logins' ? events.length === 0 : users.length === 0;

  return (
    <div className="space-y-8 animate-fade-slide">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8]">
            <Lock className="h-3.5 w-3.5" />
            Owner-only page ({ADMIN_EMAIL})
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Users &amp; Logins
          </h1>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Every sign-in and QuietGate download is sent here automatically. Only your admin Google account can view these records.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onLock}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#2B374A] hover:text-[#F1F5F9] transition-colors whitespace-nowrap"
          >
            <Lock className="h-3.5 w-3.5" />
            Lock
          </button>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-3.5 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#2B374A] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exportDisabled}
            className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-3.5 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-1">
          <div className="text-xs text-[#64748B]">Total people</div>
          <div className="font-mono text-2xl font-semibold text-[#F1F5F9]">
            {metrics.totalUsers}
          </div>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-1">
          <div className="text-xs text-[#64748B]">Logins today</div>
          <div className="font-mono text-2xl font-semibold text-[#22C55E]">
            {metrics.loginsToday}
          </div>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-1">
          <div className="text-xs text-[#64748B]">Total sign-ins</div>
          <div className="font-mono text-2xl font-semibold text-[#F1F5F9]">
            {metrics.totalSignIns}
          </div>
        </div>
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-1">
          <div className="text-xs text-[#64748B]">Downloads</div>
          <div className="font-mono text-2xl font-semibold text-[#38BDF8]">
            {metrics.totalDownloads}
          </div>
        </div>
      </section>

      {/* Main Tabbed Table */}
      <section className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-6 py-4 border-b border-[#1F2937]">
          <div className="flex items-center gap-1 rounded-lg bg-[#090D14] border border-[#1F2937] p-1 w-fit">
            <button
              type="button"
              onClick={() => setTab('logins')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'logins'
                  ? 'bg-[#161F31] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              All Logins
              <span className="font-mono text-[11px] text-[#64748B] ml-1">
                {filteredEvents.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                tab === 'users'
                  ? 'bg-[#161F31] text-[#F1F5F9]'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              People Summary
              <span className="font-mono text-[11px] text-[#64748B] ml-1">
                {filteredUsers.length}
              </span>
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name or email"
              aria-label="Search logins and users"
              className="w-56 rounded-lg border border-[#1F2937] bg-[#090D14] pl-8 pr-3 py-1.5 text-xs text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="px-6 py-4 text-xs text-[#FCA5A5] bg-[#EF4444]/10 border-b border-[#EF4444]/30 break-all">
            {error}
          </div>
        )}

        {loading ? (
          <div className="px-6 py-12 flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
            <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
            Loading records...
          </div>
        ) : tab === 'logins' ? (
          filteredEvents.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#E2E8F0]">No login events yet</p>
              <p className="text-xs text-[#94A3B8]">
                Every Google sign-in and download appears here live.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F2937] text-xs font-medium text-[#64748B]">
                    <th className="py-3 pl-6 pr-3">Account</th>
                    <th className="py-3 px-3">Event</th>
                    <th className="py-3 px-3">Detail</th>
                    <th className="py-3 pl-3 pr-6 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2937] text-xs">
                  {filteredEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[#161F31]/60 transition-colors">
                      <td className="py-3 pl-6 pr-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <UserAvatar name={ev.displayName} photoUrl={ev.photoUrl} />
                          <div className="min-w-0">
                            <div className="font-medium text-[#F1F5F9] truncate">
                              {ev.displayName}
                            </div>
                            <div className="font-mono text-[11px] text-[#64748B] truncate">
                              {ev.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            ev.eventType === 'sign_in' ? 'text-[#22C55E]' : 'text-[#38BDF8]'
                          }`}
                        >
                          {ev.eventType === 'sign_in' ? 'Sign-in' : 'Download'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[#CBD5E1] max-w-[260px] truncate">
                        {ev.detail}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right font-mono text-[#94A3B8] whitespace-nowrap">
                        {formatDateTime(ev.createdAtMs)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : filteredUsers.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-1.5">
            <p className="text-sm font-medium text-[#E2E8F0]">No matching users found</p>
            <p className="text-xs text-[#94A3B8]">
              New users appear here automatically as soon as they sign in with Google.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1F2937] text-xs font-medium text-[#64748B]">
                  <th className="py-3 pl-6 pr-3">User</th>
                  <th className="py-3 px-3 text-right">Sign-ins</th>
                  <th className="py-3 px-3 text-right">Downloads</th>
                  <th className="py-3 px-3">Last action</th>
                  <th className="py-3 px-3">First seen</th>
                  <th className="py-3 pl-3 pr-6">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F2937] text-xs">
                {filteredUsers.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#161F31]/60 transition-colors">
                    <td className="py-3 pl-6 pr-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar name={entry.displayName} photoUrl={entry.photoUrl} />
                        <div className="min-w-0">
                          <div className="font-medium text-[#F1F5F9] truncate">
                            {entry.displayName}
                          </div>
                          <div className="font-mono text-[11px] text-[#64748B] truncate">
                            {entry.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#E2E8F0] whitespace-nowrap">
                      {entry.signInCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-[#38BDF8] whitespace-nowrap">
                      {entry.downloadCount}
                    </td>
                    <td className="py-3 px-3 text-[#CBD5E1] max-w-[220px] truncate">
                      {entry.lastAction}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#64748B] whitespace-nowrap">
                      {formatDateTime(entry.firstSeenAtMs)}
                    </td>
                    <td className="py-3 pl-3 pr-6 font-mono text-[#94A3B8] whitespace-nowrap">
                      {formatDateTime(entry.lastSeenAtMs)}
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
