import { useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, User } from 'lucide-react';
import { auth, googleAuthProvider } from '../lib/firebase';
import { checkUsernameAvailable, claimInitialAccount } from '../lib/firestoreService';
import {
  extractFieldErrors,
  isEmailIdentifier,
  loginSchema,
  normalizeUsername,
  recoverySchema,
  registerSchema,
} from '../lib/validation';

type AuthMode = 'login' | 'register' | 'recovery';

interface AuthViewProps {
  initialMode?: AuthMode;
  redirectMessage?: string | null;
}

const AUTH_BACKDROP = '/src/assets/images/chatuni_auth_backdrop_1795813698416.jpg';

export function AuthView({ initialMode = 'login', redirectMessage = null }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(redirectMessage);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [backdropFailed, setBackdropFailed] = useState(false);

  function switchMode(next: AuthMode) {
    setMode(next);
    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);
  }

  function mapFirebaseAuthError(err: unknown): string {
    const code = (err as { code?: string })?.code || '';
    switch (code) {
      case 'auth/operation-not-allowed':
        return 'Email and password sign-in is not yet enabled in the Firebase Authentication console for this project. Enable the Email/Password provider in Firebase Console or continue with Google below.';
      case 'auth/email-already-in-use':
        return 'An account with that email address already exists.';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'Invalid credentials. Check your email or username and password.';
      case 'auth/too-many-requests':
        return 'Too many failed attempts. Wait a moment before trying again.';
      case 'auth/popup-closed-by-user':
        return 'Google sign-in window was closed before completing authentication.';
      default:
        return err instanceof Error ? err.message : 'Authentication request failed.';
    }
  }

  async function handleGoogleSignIn() {
    setFormError(null);
    setFormSuccess(null);
    setSubmitting(true);
    try {
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err) {
      setFormError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(e: FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);

    const parsed = registerSchema.safeParse({
      username,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    setSubmitting(true);
    try {
      const serverCheck = await fetch('/api/auth/validate-registration', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'chatuni-client',
        },
        body: JSON.stringify({
          username: parsed.data.username,
          email: parsed.data.email,
          password: parsed.data.password,
          confirmPassword: parsed.data.confirmPassword,
        }),
      });

      const serverBody = await serverCheck.json().catch(() => ({}));
      if (!serverCheck.ok) {
        if (serverBody.fieldErrors) {
          setFieldErrors(serverBody.fieldErrors);
        }
        setFormError(serverBody.error || 'Registration validation failed.');
        return;
      }

      const usernameAvailable = await checkUsernameAvailable(parsed.data.username);
      if (!usernameAvailable) {
        setFieldErrors({ username: 'That username is already taken.' });
        return;
      }

      const credential = await createUserWithEmailAndPassword(
        auth,
        parsed.data.email,
        parsed.data.password,
      );

      await sendEmailVerification(credential.user);

      if (credential.user.emailVerified) {
        await claimInitialAccount({
          uid: credential.user.uid,
          email: parsed.data.email,
          username: parsed.data.username,
          displayName: parsed.data.username,
        });
      } else {
        setFormSuccess(
          'Account created. Check your inbox to verify your email address before accessing your workspace.',
        );
      }
    } catch (err) {
      setFormError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLoginSubmit(e: FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);

    const parsed = loginSchema.safeParse({ identifier, password });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    setSubmitting(true);
    try {
      const serverCheck = await fetch('/api/auth/validate-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'chatuni-client',
        },
        body: JSON.stringify(parsed.data),
      });

      const serverBody = await serverCheck.json().catch(() => ({}));
      if (!serverCheck.ok) {
        if (serverBody.fieldErrors) {
          setFieldErrors(serverBody.fieldErrors);
        }
        setFormError(serverBody.error || 'Login validation failed.');
        return;
      }

      if (!isEmailIdentifier(parsed.data.identifier)) {
        const cleanHandle = normalizeUsername(parsed.data.identifier);
        const isFree = await checkUsernameAvailable(cleanHandle);
        if (isFree) {
          setFieldErrors({ identifier: 'No account found with that username.' });
          return;
        }
        setFormError(
          'Username lookup stays private when PII isolation is active. Sign in with your registered email address or Google account.',
        );
        return;
      }

      await signInWithEmailAndPassword(auth, parsed.data.identifier.trim(), parsed.data.password);
    } catch (err) {
      setFormError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecoverySubmit(e: FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setFormSuccess(null);

    const parsed = recoverySchema.safeParse({ email: recoveryEmail });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    setSubmitting(true);
    try {
      const serverCheck = await fetch('/api/auth/validate-recovery', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'chatuni-client',
        },
        body: JSON.stringify({ email: parsed.data.email }),
      });

      const serverBody = await serverCheck.json().catch(() => ({}));
      if (!serverCheck.ok) {
        setFormError(serverBody.error || 'Unable to process recovery request.');
        return;
      }

      await sendPasswordResetEmail(auth, parsed.data.email);
      setFormSuccess(
        `If an account exists for ${parsed.data.email}, a password reset link has been sent.`,
      );
    } catch (err) {
      setFormError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#09090E] text-zinc-100 grid lg:grid-cols-12">
      {/* Left Editorial Visual Panel */}
      <div className="relative hidden lg:flex lg:col-span-6 xl:col-span-7 flex-col justify-between p-12 overflow-hidden border-r border-white/[0.07]">
        {!backdropFailed ? (
          <img
            src={AUTH_BACKDROP}
            alt="Chatuni dark architectural glass environment"
            referrerPolicy="no-referrer"
            onError={() => setBackdropFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-75"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#161026] via-[#0D0D16] to-[#09090E]" />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#09090E] via-[#09090E]/55 to-[#09090E]/40"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-950/50">
            <span className="font-display font-bold text-white text-base">C</span>
          </div>
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            Chatuni 2.0
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-6">
          <h1 className="font-display text-4xl xl:text-5xl font-semibold tracking-tight text-white leading-[1.12] [text-wrap:balance]">
            Focused social messaging built on verified identity.
          </h1>
          <p className="text-base text-zinc-300 leading-relaxed max-w-lg">
            Claim your unique handle, customize your public profile card, and prepare your workspace
            for private threads, channels, and real-time voice rooms.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-zinc-400">
            <span>Unique handles</span>
            <span aria-hidden="true">·</span>
            <span>Isolated account privacy</span>
            <span aria-hidden="true">·</span>
            <span>Persistent cloud profiles</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Column */}
      <main className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md space-y-8">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
              <span className="font-display font-bold text-white text-base">C</span>
            </div>
            <span className="font-display text-lg font-semibold tracking-tight text-white">
              Chatuni 2.0
            </span>
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.01em] text-white">
              {mode === 'login' && 'Sign in to Chatuni'}
              {mode === 'register' && 'Create your account'}
              {mode === 'recovery' && 'Reset your password'}
            </h2>
            <p className="text-sm text-zinc-400">
              {mode === 'login' && 'Access your protected workspace, profile, and notifications.'}
              {mode === 'register' && 'Reserve a unique username and secure your Chatuni account.'}
              {mode === 'recovery' && 'Enter your account email to receive a password reset link.'}
            </p>
          </div>

          {/* Mode Segmented Switch */}
          {mode !== 'recovery' && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#12121B] border border-white/[0.08]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`py-2 px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`py-2 px-4 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Create account
              </button>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div
              role="status"
              className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-sm text-emerald-200"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{formSuccess}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-identifier" className="block text-sm font-medium text-zinc-200">
                  Email or username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@domain.com or handle"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#12121B] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                </div>
                {fieldErrors.identifier && (
                  <p className="text-xs text-rose-400">{fieldErrors.identifier}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-sm font-medium text-zinc-200">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode('recovery')}
                    className="text-xs font-medium text-purple-400 hover:text-purple-300 transition-colors"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-[#12121B] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-xs text-rose-400">{fieldErrors.password}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-all"
              >
                <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="reg-username" className="block text-sm font-medium text-zinc-200">
                  Username
                </label>
                <div className="relative">
                  <span className="text-sm font-mono text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
                    @
                  </span>
                  <input
                    id="reg-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="alex_rivera"
                    className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[#12121B] border border-white/10 text-sm font-mono text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                </div>
                {fieldErrors.username ? (
                  <p className="text-xs text-rose-400">{fieldErrors.username}</p>
                ) : (
                  <p className="text-xs text-zinc-500">
                    3–24 characters using lowercase letters, numbers, or underscores.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="block text-sm font-medium text-zinc-200">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#12121B] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                </div>
                {fieldErrors.email && <p className="text-xs text-rose-400">{fieldErrors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-password" className="block text-sm font-medium text-zinc-200">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 chars, mixed case + number"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl bg-[#12121B] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 p-1"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p className="text-xs text-rose-400">{fieldErrors.password}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reg-confirm-password"
                  className="block text-sm font-medium text-zinc-200"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="reg-confirm-password"
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#12121B] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="text-xs text-rose-400">{fieldErrors.confirmPassword}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-all"
              >
                <span>{submitting ? 'Creating account...' : 'Create account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'recovery' && (
            <form onSubmit={handleRecoverySubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="rec-email" className="block text-sm font-medium text-zinc-200">
                  Account email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="rec-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#12121B] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                </div>
                {fieldErrors.email && <p className="text-xs text-rose-400">{fieldErrors.email}</p>}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-all"
              >
                <span>{submitting ? 'Sending link...' : 'Send reset link'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                Back to sign in
              </button>
            </form>
          )}

          {mode !== 'recovery' && (
            <div className="space-y-4 pt-2 border-t border-white/[0.07]">
              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-3 py-2.5 px-4 rounded-xl bg-[#12121B] hover:bg-[#191926] border border-white/10 text-sm font-medium text-zinc-100 transition-colors disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.9C6.2 7.2 8.9 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.3 14.7c-.2-.8-.4-1.7-.4-2.7s.2-1.9.4-2.7L1.6 6.4C.6 8.3 0 10.6 0 13s.6 4.7 1.6 6.6l3.7-2.9z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.2 0 6-1.1 8-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.9C3.5 21.4 7.4 24 12 24z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
