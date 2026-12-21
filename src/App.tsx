import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { Check, Download, KeyRound, Loader2, Lock, LogOut, Menu, Save, Trash2 } from 'lucide-react';
import {
  ActiveView,
  DEFAULT_CONFIG,
  ProxyConfig,
  SimulatedLogEntry,
} from './types';
import { downloadQuietGateZip, PACKAGE_ZIP_FILENAME } from './utils/zipBundle';
import { auth, googleProvider, testConnection } from './firebase';
import {
  deleteUserConfig,
  ensureUserProfile,
  listUserConfigs,
  SavedProxyProfile,
  saveUserConfig,
} from './services/cloudConfigs';
import {
  isUserAdmin,
  recordUserDownload,
  recordUserSignIn,
} from './services/userDirectory';
import { AdminSessionResult, lockAdminSession } from './services/adminAuth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginWall } from './components/LoginWall';
import { Sidebar } from './components/Sidebar';
import { BuilderView } from './components/BuilderView';
import { SimulatorView } from './components/SimulatorView';
import { CodeView } from './components/CodeView';
import { SetupView } from './components/SetupView';
import { SecurityView } from './components/SecurityView';
import { AdminView } from './components/AdminView';
import { AdminUnlockModal } from './components/AdminUnlockModal';

const VIEW_LABELS: Record<ActiveView, string> = {
  setup: 'Setup Kit',
  builder: 'Builder',
  simulator: 'Traffic Simulator',
  code: 'Generated Code',
  security: 'Security & Design',
  admin: 'Users & Logins',
};

function WorkspaceApp() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const recordedUidRef = useRef<string | null>(null);

  // Admin unlock token lives strictly in React memory (never persisted in browser storage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  const [activeView, setActiveView] = useState<ActiveView>('setup');
  const [config, setConfig] = useState<ProxyConfig>(DEFAULT_CONFIG);
  const [profileName, setProfileName] = useState('Default Local Proxy');
  const [activeProfileId, setActiveProfileId] = useState('default');
  const [savedProfiles, setSavedProfiles] = useState<SavedProxyProfile[]>([]);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);

  const [logs, setLogs] = useState<SimulatedLogEntry[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const canUnlockAdmin = isUserAdmin(user);
  const adminUnlocked = canUnlockAdmin && adminToken !== null;

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        recordedUidRef.current = null;
        setAdminToken(null);
        setAdminModalOpen(false);
        setSavedProfiles([]);
        setConfig(DEFAULT_CONFIG);
        setProfileName('Default Local Proxy');
        setActiveProfileId('default');
        setActiveView('setup');
      }
    });
    return unsubscribe;
  }, []);

  // Optional keyboard shortcut (Ctrl+Shift+A / Cmd+Shift+A) to open the Admin Unlock popup
  useEffect(() => {
    if (!user) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        if (adminUnlocked) {
          setActiveView('admin');
        } else {
          setAdminModalOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [user, adminUnlocked]);

  // Load private profile, record sign-in once per session for admin visibility, and load saved configs
  useEffect(() => {
    if (!authReady || !user) return;
    let cancelled = false;
    setCloudLoading(true);
    (async () => {
      try {
        await ensureUserProfile(user);
        if (recordedUidRef.current !== user.uid) {
          recordedUidRef.current = user.uid;
          await recordUserSignIn(user);
        }
        const list = await listUserConfigs(user.uid);
        if (cancelled) return;
        setSavedProfiles(list);
        if (list.length > 0) {
          setConfig(list[0].config);
          setActiveProfileId(list[0].id);
          setProfileName(list[0].name);
        }
      } catch (err) {
        console.error('Failed to sync user workspace:', err);
        if (!cancelled) {
          showToast('Could not load your saved profiles.');
        }
      } finally {
        if (!cancelled) setCloudLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, showToast]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Browser blocked the sign-in popup. Allow popups and try again.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Unable to sign in right now.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleAdminUnlocked = useCallback(
    (session: AdminSessionResult) => {
      setAdminToken(session.token);
      setAdminModalOpen(false);
      setActiveView('admin');
      showToast('Admin privileges unlocked');
    },
    [showToast]
  );

  const handleLockAdmin = useCallback(() => {
    const token = adminToken;
    setAdminToken(null);
    setActiveView((prev) => (prev === 'admin' ? 'setup' : prev));
    void lockAdminSession(token);
    showToast('Admin access locked');
  }, [adminToken, showToast]);

  const handleSignOut = async () => {
    const token = adminToken;
    setAdminToken(null);
    setAdminModalOpen(false);
    setActiveView('setup');
    void lockAdminSession(token);
    try {
      await signOut(auth);
      showToast('Signed out');
    } catch {
      showToast('Failed to sign out');
    }
  };

  const handleTrackDownload = useCallback(
    (actionLabel: string) => {
      if (!user) return;
      void recordUserDownload(user, actionLabel);
    },
    [user]
  );

  const handleSaveCloud = async () => {
    if (!user || savingCloud) return;
    setSavingCloud(true);
    try {
      const cleanName = profileName.trim() || 'Default Local Proxy';
      const targetId =
        activeProfileId ||
        cleanName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').slice(0, 60) ||
        'default';
      const saved = await saveUserConfig(user.uid, targetId, cleanName, config);
      setActiveProfileId(saved.id);
      setProfileName(saved.name);
      setSavedProfiles((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        if (exists) return prev.map((p) => (p.id === saved.id ? saved : p));
        return [saved, ...prev];
      });
      showToast(`Saved "${saved.name}" to your account`);
    } catch {
      showToast('Could not save profile');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleSaveAsNew = async () => {
    if (!user || savingCloud) return;
    setSavingCloud(true);
    try {
      const cleanName = profileName.trim() || `Profile ${savedProfiles.length + 1}`;
      const newId = `cfg-${Date.now()}`;
      const saved = await saveUserConfig(user.uid, newId, cleanName, config);
      setActiveProfileId(saved.id);
      setSavedProfiles((prev) => [saved, ...prev]);
      showToast(`Created "${saved.name}"`);
    } catch {
      showToast('Could not create profile');
    } finally {
      setSavingCloud(false);
    }
  };

  const handleLoadProfile = (profile: SavedProxyProfile) => {
    setConfig(profile.config);
    setActiveProfileId(profile.id);
    setProfileName(profile.name);
    showToast(`Loaded "${profile.name}"`);
  };

  const handleDeleteProfile = async (profileId: string) => {
    if (!user) return;
    try {
      await deleteUserConfig(user.uid, profileId);
      setSavedProfiles((prev) => prev.filter((p) => p.id !== profileId));
      if (activeProfileId === profileId) {
        setActiveProfileId('default');
      }
      showToast('Deleted saved profile');
    } catch {
      showToast('Could not delete profile');
    }
  };

  const handleDownloadFolder = async () => {
    try {
      await downloadQuietGateZip(config);
      showToast(`Downloaded ${PACKAGE_ZIP_FILENAME}`);
      handleTrackDownload(`Downloaded ${PACKAGE_ZIP_FILENAME}`);
    } catch {
      showToast('Could not create ZIP folder');
    }
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_CONFIG);
    showToast('Restored default configuration');
  };

  const handleAddLog = useCallback((entry: SimulatedLogEntry) => {
    setLogs((prev) => [entry, ...prev].slice(0, 150));
  }, []);

  const handleClearLogs = useCallback(() => {
    setLogs([]);
    showToast('Cleared simulated logs');
  }, [showToast]);

  // Auth loading state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0F17] text-[#94A3B8] flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
          Loading workspace...
        </div>
      </div>
    );
  }

  // Login wall: required before entering Setup Kit & workspace
  if (!user) {
    return (
      <LoginWall
        onSignIn={handleSignIn}
        loading={signingIn}
        error={authError}
      />
    );
  }

  const currentView: ActiveView =
    activeView === 'admin' && !adminUnlocked ? 'setup' : activeView;

  return (
    <div className="flex min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      <Sidebar
        activeView={currentView}
        onSelectView={setActiveView}
        config={config}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        user={user}
        canUnlockAdmin={canUnlockAdmin}
        isAdminUnlocked={adminUnlocked}
        onOpenAdminUnlock={() => setAdminModalOpen(true)}
        onLockAdmin={handleLockAdmin}
        onSignOut={handleSignOut}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal workspace header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#1F2937] bg-[#0B0F17]/95 backdrop-blur-sm px-4 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#1F2937] bg-[#111827] text-[#CBD5E1] hover:text-[#F1F5F9] transition-colors shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-display font-semibold text-[#F1F5F9] whitespace-nowrap shrink-0">
                QuietGate
              </span>
              <span className="text-[#475569]" aria-hidden="true">
                /
              </span>
              <span className="text-[#94A3B8] whitespace-nowrap truncate">
                {VIEW_LABELS[currentView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canUnlockAdmin && !adminUnlocked && (
              <button
                type="button"
                onClick={() => setAdminModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#38BDF8]/60 hover:text-[#F1F5F9] transition-colors whitespace-nowrap shrink-0"
              >
                <KeyRound className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span className="hidden sm:inline">Admin</span>
              </button>
            )}
            {canUnlockAdmin && adminUnlocked && (
              <button
                type="button"
                onClick={handleLockAdmin}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B374A] bg-[#161F31] px-3 py-2 text-xs font-medium text-[#38BDF8] hover:border-[#38BDF8]/70 transition-colors whitespace-nowrap shrink-0"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Lock Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#111827] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#EF4444]/50 hover:text-[#FCA5A5] transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadFolder}
              className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Download QuietGate (.zip)</span>
              <span className="md:hidden">Download</span>
            </button>
          </div>
        </header>

        {/* Main viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-6">
          {/* Private Cloud Profiles Bar on Builder view */}
          {currentView === 'builder' && (
            <section className="rounded-xl border border-[#1F2937] bg-[#111827] px-5 py-4 space-y-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <span className="text-xs font-medium text-[#94A3B8] whitespace-nowrap">
                    Saved profile
                  </span>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    maxLength={80}
                    placeholder="Profile name"
                    aria-label="Saved profile name"
                    className="w-56 rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-1.5 text-xs text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none"
                  />
                  {cloudLoading && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Syncing...
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleSaveCloud}
                    disabled={savingCloud}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#161F31] border border-[#2B374A] px-3 py-1.5 text-xs font-medium text-[#F1F5F9] hover:border-[#38BDF8]/60 disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5 text-[#38BDF8]" />
                    {savingCloud ? 'Saving...' : 'Save to Account'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAsNew}
                    disabled={savingCloud}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#090D14] px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Save as New
                  </button>
                </div>
              </div>

              {savedProfiles.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1F2937]">
                  <span className="text-[11px] text-[#64748B] mr-1">Your profiles:</span>
                  {savedProfiles.map((p) => {
                    const isSelected = p.id === activeProfileId;
                    return (
                      <div
                        key={p.id}
                        className={`inline-flex items-center rounded-md border text-xs transition-colors ${
                          isSelected
                            ? 'border-[#38BDF8]/60 bg-[#38BDF8]/10 text-[#F1F5F9]'
                            : 'border-[#1F2937] bg-[#090D14] text-[#94A3B8] hover:text-[#F1F5F9]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadProfile(p)}
                          className="px-2.5 py-1 whitespace-nowrap"
                        >
                          {p.name}
                          <span className="ml-1.5 font-mono text-[10px] text-[#64748B]">
                            :{p.config.port}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProfile(p.id)}
                          aria-label={`Delete ${p.name}`}
                          className="px-1.5 py-1 text-[#64748B] hover:text-[#EF4444] border-l border-[#1F2937] transition-colors"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {currentView === 'setup' && (
            <SetupView
              config={config}
              onNotify={showToast}
              onTrackDownload={handleTrackDownload}
            />
          )}
          {currentView === 'builder' && (
            <BuilderView
              config={config}
              onChange={setConfig}
              onResetDefaults={handleResetDefaults}
              onNotify={showToast}
              onOpenCode={() => setActiveView('code')}
              onOpenSimulator={() => setActiveView('simulator')}
            />
          )}
          {currentView === 'simulator' && (
            <SimulatorView
              config={config}
              logs={logs}
              onAddLog={handleAddLog}
              onClearLogs={handleClearLogs}
            />
          )}
          {currentView === 'code' && (
            <CodeView config={config} onNotify={showToast} />
          )}
          {currentView === 'security' && <SecurityView />}
          {currentView === 'admin' && adminUnlocked && (
            <AdminView onNotify={showToast} onLock={handleLockAdmin} />
          )}
        </main>
      </div>

      <AdminUnlockModal
        open={adminModalOpen}
        canUnlockAdmin={canUnlockAdmin}
        onClose={() => setAdminModalOpen(false)}
        onUnlocked={handleAdminUnlocked}
      />

      {/* Subtle transient feedback toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#161F31] px-4 py-2.5 text-xs font-medium text-[#F1F5F9] shadow-lg animate-fade-slide"
        >
          <Check className="h-3.5 w-3.5 text-[#22C55E]" />
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceApp />
    </ErrorBoundary>
  );
}
