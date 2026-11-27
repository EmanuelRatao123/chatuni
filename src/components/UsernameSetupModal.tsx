import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, LogOut } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { claimInitialAccount, checkUsernameAvailable } from '../lib/firestoreService';
import { normalizeUsername, usernameSchema } from '../lib/validation';
import { ModalPortal } from './ModalPortal';

interface UsernameSetupModalProps {
  firebaseUser: FirebaseUser;
  onCompleted: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function UsernameSetupModal({
  firebaseUser,
  onCompleted,
  onSignOut,
}: UsernameSetupModalProps) {
  const suggestedHandle = (firebaseUser.email?.split('@')[0] || 'member')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .slice(0, 20);

  const [username, setUsername] = useState(suggestedHandle.length >= 3 ? suggestedHandle : '');
  const [displayName, setDisplayName] = useState(
    firebaseUser.displayName?.slice(0, 40) || suggestedHandle || 'Chatuni Member',
  );
  const [checking, setChecking] = useState(false);
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function handleCheckAvailability() {
    setError(null);
    setAvailabilityMessage(null);
    const parsed = usernameSchema.safeParse(username);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Invalid username format.');
      return;
    }
    setChecking(true);
    try {
      const free = await checkUsernameAvailable(parsed.data);
      if (!isMountedRef.current) return;

      if (free) {
        setAvailabilityMessage(`@${parsed.data} is available.`);
      } else {
        setError(`@${parsed.data} is already taken.`);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err instanceof Error ? err.message : 'Could not verify username availability.');
      }
    } finally {
      if (isMountedRef.current) {
        setChecking(false);
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setAvailabilityMessage(null);

    const parsed = usernameSchema.safeParse(username);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Enter a valid username.');
      return;
    }
    const cleanDisplay = displayName.trim();
    if (!cleanDisplay || cleanDisplay.length > 40) {
      setError('Display name must be between 1 and 40 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await claimInitialAccount({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        username: normalizeUsername(parsed.data),
        displayName: cleanDisplay,
        avatarUrl: firebaseUser.photoURL || undefined,
      });
      await onCompleted();
    } catch (err) {
      if (isMountedRef.current) {
        setError(err instanceof Error ? err.message : 'Unable to finish account setup.');
      }
    } finally {
      if (isMountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  return (
    <ModalPortal open={true}>
      <div
        key="username-setup-modal"
        className="fixed inset-0 z-50 bg-[#09090E] text-zinc-100 flex items-center justify-center p-6 overflow-y-auto"
      >
        <div className="w-full max-w-md rounded-2xl bg-[#12121B] border border-white/10 p-7 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-semibold text-white">
              <span>Claim your Chatuni handle</span>
            </h1>
            <p className="text-sm text-zinc-400">
              <span>Choose a unique username and display name for </span>
              <span translate="no" className="notranslate text-zinc-200">
                {firebaseUser.email}
              </span>
              <span>.</span>
            </p>
          </div>

          {error && (
            <div
              key="setup-error"
              role="alert"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {availabilityMessage && (
            <div
              key="setup-availability"
              role="status"
              className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-sm text-emerald-200"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{availabilityMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="setup-username" className="block text-sm font-medium text-zinc-200">
                <span>Username</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span
                    translate="no"
                    className="notranslate text-sm font-mono text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    @
                  </span>
                  <input
                    id="setup-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="your_handle"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 text-sm font-mono text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCheckAvailability}
                  disabled={checking}
                  className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0 transition-colors"
                >
                  <span key={checking ? 'checking-handle' : 'check-handle'}>
                    {checking ? 'Checking...' : 'Check'}
                  </span>
                </button>
              </div>
              <p className="text-xs text-zinc-500">
                <span>3–24 lowercase letters, numbers, or underscores.</span>
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="setup-display-name" className="block text-sm font-medium text-zinc-200">
                <span>Display name</span>
              </label>
              <input
                id="setup-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={40}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 text-sm text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-sm text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign out</span>
              </button>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-all"
              >
                <span key={submitting ? 'setup-saving' : 'setup-idle'}>
                  {submitting ? 'Saving...' : 'Complete setup'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </ModalPortal>
  );
}
