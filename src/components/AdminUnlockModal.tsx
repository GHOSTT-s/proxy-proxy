import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2, Lock, ShieldAlert, X } from 'lucide-react';
import {
  AdminAuthMode,
  AdminSessionResult,
  fetchAdminAuthMode,
  setupAdminPassword,
  unlockAdminWithPassword,
} from '../services/adminAuth';

interface AdminUnlockModalProps {
  open: boolean;
  canUnlockAdmin: boolean;
  onClose: () => void;
  onUnlocked: (session: AdminSessionResult) => void;
}

export const AdminUnlockModal: React.FC<AdminUnlockModalProps> = ({
  open,
  canUnlockAdmin,
  onClose,
  onUnlocked,
}) => {
  const [mode, setMode] = useState<AdminAuthMode | null>(null);
  const [loadingMode, setLoadingMode] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError(null);

    if (!canUnlockAdmin) {
      setMode(null);
      return;
    }

    let cancelled = false;
    setLoadingMode(true);
    fetchAdminAuthMode()
      .then((nextMode) => {
        if (!cancelled) setMode(nextMode);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to check admin status.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMode(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, canUnlockAdmin]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isSetup = mode === 'unclaimed';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canUnlockAdmin || submitting || !mode) return;
    setError(null);

    if (isSetup) {
      if (password.length < 8) {
        setError('Choose a password with at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await setupAdminPassword(password);
        setPassword('');
        setConfirmPassword('');
        onUnlocked(session);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not set admin password.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Enter your admin password.');
      return;
    }
    setSubmitting(true);
    try {
      const session = await unlockAdminWithPassword(password);
      setPassword('');
      onUnlocked(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Incorrect admin password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-unlock-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#1F2937] bg-[#111827] shadow-2xl overflow-hidden animate-fade-slide">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#1F2937]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#161F31] border border-[#2B374A] text-[#38BDF8]">
              {canUnlockAdmin ? <KeyRound className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            </div>
            <h2 id="admin-unlock-title" className="text-sm font-semibold text-[#F1F5F9]">
              {!canUnlockAdmin
                ? 'Admin Access Restricted'
                : isSetup
                ? 'Set Admin Password'
                : 'Unlock Admin Access'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#94A3B8] hover:bg-[#161F31] hover:text-[#F1F5F9] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {!canUnlockAdmin ? (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-4 text-xs text-[#FCD34D] leading-relaxed">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <p>
                  Not every account can become an admin. Only the owner&apos;s verified Google account can unlock the admin dashboard.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-lg bg-[#161F31] border border-[#2B374A] px-4 py-2.5 text-xs font-medium text-[#F1F5F9] hover:border-[#38BDF8]/60 transition-colors"
              >
                Close
              </button>
            </div>
          ) : loadingMode ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
              Checking verification status...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                {isSetup
                  ? 'First-time setup: choose a password (8+ characters) to protect your owner-only dashboard. It is verified on the server and never saved in the README.'
                  : 'Enter your admin password to unlock Users & Logins for this session.'}
              </p>

              <div className="space-y-1.5">
                <label htmlFor="admin-password-input" className="block text-xs font-medium text-[#CBD5E1]">
                  {isSetup ? 'New admin password' : 'Admin password'}
                </label>
                <div className="relative">
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoFocus
                    autoComplete={isSetup ? 'new-password' : 'current-password'}
                    placeholder={isSetup ? 'At least 8 characters' : 'Enter password'}
                    maxLength={128}
                    className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] pl-3.5 pr-10 py-2.5 text-sm text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#CBD5E1] transition-colors"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {isSetup && (
                <div className="space-y-1.5">
                  <label htmlFor="admin-password-confirm" className="block text-xs font-medium text-[#CBD5E1]">
                    Confirm password
                  </label>
                  <input
                    id="admin-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    maxLength={128}
                    className="w-full rounded-lg border border-[#1F2937] bg-[#090D14] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder-[#475569] focus:border-[#38BDF8] focus:outline-none"
                  />
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                  {error}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#1F2937] bg-[#090D14] px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !mode}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0B0F17] hover:bg-[#7DD3FC] disabled:opacity-50 transition-colors"
                >
                  {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isSetup ? 'Set Password & Unlock' : 'Unlock Admin'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
