import { useEffect, useRef, useState } from 'react';
import { sendPasswordResetEmail, type User as FirebaseUser } from 'firebase/auth';
import { CheckCircle2, HardDrive, KeyRound, ShieldCheck } from 'lucide-react';
import { auth } from '../lib/firebase';
import type { StorageProviderStatus } from '../lib/storageAdapter';
import type { UserAccountRecord } from '../lib/firestoreService';

interface SettingsViewProps {
  firebaseUser: FirebaseUser;
  account: UserAccountRecord;
  storageStatus: StorageProviderStatus | null;
}

export function SettingsView({ firebaseUser, account, storageStatus }: SettingsViewProps) {
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  async function handlePasswordReset() {
    setResetMessage(null);
    setResetError(null);
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, account.email);
      if (isMountedRef.current) {
        setResetMessage(`Password reset instructions sent to ${account.email}.`);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setResetError(err instanceof Error ? err.message : 'Unable to send password reset email.');
      }
    } finally {
      if (isMountedRef.current) {
        setSendingReset(false);
      }
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
          <span>Settings</span>
        </h1>
        <p className="text-sm text-zinc-400">
          <span>
            Manage your authentication security, session overview, and storage integration status.
          </span>
        </p>
      </div>

      <section className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-white">
              <span>Authentication & session security</span>
            </h2>
            <p className="text-sm text-zinc-400">
              <span>
                Sessions are verified with Firebase ID tokens on protected server validation routes
                and scoped Firestore security rules.
              </span>
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-zinc-200">
              <span>Password recovery email</span>
            </p>
            <p className="text-xs text-zinc-400">
              <span>Send a password reset link to </span>
              <span translate="no" className="notranslate text-zinc-200">
                {account.email}
              </span>
              <span>.</span>
            </p>
          </div>

          <button
            type="button"
            onClick={handlePasswordReset}
            disabled={sendingReset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-sm font-medium text-zinc-100 whitespace-nowrap shrink-0 transition-colors"
          >
            <KeyRound className="w-4 h-4 text-purple-400" />
            <span key={sendingReset ? 'sending-reset' : 'send-reset'}>
              {sendingReset ? 'Sending...' : 'Send reset email'}
            </span>
          </button>
        </div>

        {resetMessage && (
          <div key="reset-success" className="flex items-center gap-2 text-xs text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{resetMessage}</span>
          </div>
        )}
        {resetError && (
          <p key="reset-error" className="text-xs text-rose-400">
            <span>{resetError}</span>
          </p>
        )}

        <div className="pt-4 border-t border-white/[0.07] grid sm:grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-xs text-zinc-500">Sign-in providers linked</p>
            <p translate="no" className="notranslate text-zinc-200 mt-0.5">
              {firebaseUser.providerData.map((p) => p.providerId).join(', ') || 'password'}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500">Email verification status</p>
            <p className="text-zinc-200 mt-0.5">
              <span key={firebaseUser.emailVerified ? 'status-verified' : 'status-unverified'}>
                {firebaseUser.emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-5 h-5 text-indigo-400" />
          <h2 className="font-display text-base font-semibold text-white">
            <span>File storage integration</span>
          </h2>
        </div>
        <p className="text-sm text-zinc-400 leading-relaxed">
          <span key={storageStatus?.configured ? 'settings-storage-on' : 'settings-storage-off'}>
            {storageStatus?.message ??
              'External file storage is not configured. Configure BLOB_READ_WRITE_TOKEN or S3 credentials before enabling direct media uploads.'}
          </span>
        </p>
      </section>
    </div>
  );
}
