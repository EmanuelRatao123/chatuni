import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut, type User as FirebaseUser } from 'firebase/auth';
import { MailCheck, Menu } from 'lucide-react';
import { auth } from './lib/firebase';
import {
  fetchUserAccountAndProfile,
  subscribeUserNotifications,
  type UserAccountRecord,
  type UserNotificationRecord,
  type UserProfileRecord,
} from './lib/firestoreService';
import {
  DASHBOARD_NAV_ITEMS,
  isProtectedPath,
  pathFromRoute,
  routeFromPath,
  type DashboardRouteId,
} from './lib/navigation';
import type { StorageProviderStatus } from './lib/storageAdapter';
import { AuthView } from './components/AuthView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeView } from './components/HomeView';
import { NotificationsView } from './components/NotificationsView';
import { PlannedModuleView } from './components/PlannedModuleView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { UsernameSetupModal } from './components/UsernameSetupModal';

function ChatuniShell() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [account, setAccount] = useState<UserAccountRecord | null>(null);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [loadingAccount, setLoadingAccount] = useState(false);
  const [notifications, setNotifications] = useState<UserNotificationRecord[]>([]);
  const [storageStatus, setStorageStatus] = useState<StorageProviderStatus | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [redirectMessage, setRedirectMessage] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  const navigatePath = useCallback((nextPath: string, replace = false) => {
    if (window.location.pathname !== nextPath) {
      if (replace) {
        window.history.replaceState({}, '', nextPath);
      } else {
        window.history.pushState({}, '', nextPath);
      }
    }
    setPathname(nextPath);
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => {
        if (data?.externalStorage) {
          setStorageStatus(data.externalStorage as StorageProviderStatus);
        }
      })
      .catch(() => {
        // Ignore transient health fetch failures
      });
  }, []);

  const loadAccountData = useCallback(async (uid: string) => {
    setLoadingAccount(true);
    try {
      const data = await fetchUserAccountAndProfile(uid);
      setAccount(data.account);
      setProfile(data.profile);
    } finally {
      setLoadingAccount(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (!user) {
        setAccount(null);
        setProfile(null);
        setNotifications([]);
        if (isProtectedPath(window.location.pathname)) {
          setRedirectMessage('Sign in to access your Chatuni dashboard.');
          navigatePath('/login', true);
        }
      } else {
        setRedirectMessage(null);
        if (window.location.pathname === '/' || window.location.pathname === '/login' || window.location.pathname === '/register') {
          navigatePath('/dashboard', true);
        }
        if (user.emailVerified) {
          void loadAccountData(user.uid);
        }
      }
    });
    return () => unsub();
  }, [loadAccountData, navigatePath]);

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !profile) {
      setNotifications([]);
      return;
    }
    const unsub = subscribeUserNotifications(firebaseUser.uid, (items) => {
      setNotifications(items);
    });
    return () => unsub();
  }, [firebaseUser, profile]);

  async function handleSignOut() {
    await signOut(auth);
    navigatePath('/login', true);
  }

  function handleNavigateRoute(route: DashboardRouteId) {
    navigatePath(pathFromRoute(route));
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#09090E] text-zinc-300 flex items-center justify-center">
        <p className="text-sm text-zinc-400">Initializing session...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    const initialMode = pathname === '/register' ? 'register' : 'login';
    return <AuthView initialMode={initialMode} redirectMessage={redirectMessage} />;
  }

  if (!firebaseUser.emailVerified) {
    return (
      <div className="min-h-screen bg-[#09090E] text-zinc-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-[#12121B] border border-white/10 p-7 space-y-5">
          <div className="w-10 h-10 rounded-xl bg-purple-600/20 border border-purple-500/30 flex items-center justify-center">
            <MailCheck className="w-5 h-5 text-purple-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-xl font-semibold text-white">
              Verify your email address
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              We sent a verification link to <span className="text-zinc-200">{firebaseUser.email}</span>.
              Verify your email, then refresh this page to finish setting up your Chatuni profile.
            </p>
          </div>
          {resendMessage && <p className="text-xs text-emerald-300">{resendMessage}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await firebaseUser.reload();
                if (auth.currentUser?.emailVerified) {
                  await loadAccountData(auth.currentUser.uid);
                } else {
                  setResendMessage('Email is still unverified. Click the link in your inbox first.');
                }
              }}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
            >
              I verified my email
            </button>
            <button
              type="button"
              onClick={async () => {
                await sendEmailVerification(firebaseUser);
                setResendMessage('Verification email sent again.');
              }}
              className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 text-sm font-medium transition-colors"
            >
              Resend link
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-3 py-2 text-sm text-zinc-400 hover:text-zinc-100"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loadingAccount && !profile) {
    return (
      <div className="min-h-screen bg-[#09090E] text-zinc-300 flex items-center justify-center">
        <p className="text-sm text-zinc-400">Loading your profile...</p>
      </div>
    );
  }

  if (!account || !profile) {
    return (
      <UsernameSetupModal
        firebaseUser={firebaseUser}
        onCompleted={() => loadAccountData(firebaseUser.uid)}
        onSignOut={handleSignOut}
      />
    );
  }

  const activeRoute = routeFromPath(pathname);
  const currentNav = DASHBOARD_NAV_ITEMS.find((item) => item.id === activeRoute);
  const unreadNotifications = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen bg-[#09090E] text-zinc-100 flex">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={handleNavigateRoute}
        profile={profile}
        unreadNotifications={unreadNotifications}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-8 border-b border-white/[0.07] bg-[#09090E]/90 backdrop-blur-sm flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-medium text-zinc-300 truncate">
              Chatuni 2.0 <span className="text-zinc-600 mx-1.5">/</span>{' '}
              <span className="text-white">{currentNav?.label ?? 'Home'}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => handleNavigateRoute('profile')}
            className="text-xs font-mono text-zinc-400 hover:text-purple-300 transition-colors whitespace-nowrap shrink-0"
          >
            @{profile.username}
          </button>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10">
          {activeRoute === 'home' && (
            <HomeView
              account={account}
              profile={profile}
              unreadNotifications={unreadNotifications}
              onNavigate={handleNavigateRoute}
            />
          )}
          {activeRoute === 'profile' && (
            <ProfileView
              firebaseUser={firebaseUser}
              account={account}
              profile={profile}
              storageStatus={storageStatus}
              onProfileSaved={() => loadAccountData(firebaseUser.uid)}
            />
          )}
          {activeRoute === 'notifications' && <NotificationsView notifications={notifications} />}
          {activeRoute === 'settings' && (
            <SettingsView
              firebaseUser={firebaseUser}
              account={account}
              storageStatus={storageStatus}
            />
          )}
          {(activeRoute === 'messages' ||
            activeRoute === 'friends' ||
            activeRoute === 'global-chat' ||
            activeRoute === 'groups' ||
            activeRoute === 'calls') && (
            <PlannedModuleView moduleId={activeRoute} onNavigate={handleNavigateRoute} />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ChatuniShell />
    </ErrorBoundary>
  );
}
