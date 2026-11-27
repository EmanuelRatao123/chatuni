import { ArrowRight, Bell, CheckCircle2, Lock, User } from 'lucide-react';
import { ACCENT_THEME_MAP, type DashboardRouteId } from '../lib/navigation';
import type { UserAccountRecord, UserProfileRecord } from '../lib/firestoreService';

interface HomeViewProps {
  account: UserAccountRecord;
  profile: UserProfileRecord;
  unreadNotifications: number;
  onNavigate: (route: DashboardRouteId) => void;
}

export function HomeView({
  account,
  profile,
  unreadNotifications,
  onNavigate,
}: HomeViewProps) {
  const accent = ACCENT_THEME_MAP[profile.accentColor] ?? ACCENT_THEME_MAP.purple;
  const hasBio = Boolean(profile.bio.trim());
  const completedSteps = [
    Boolean(profile.displayName),
    Boolean(profile.username),
    hasBio,
    Boolean(profile.avatarUrl),
    Boolean(profile.bannerUrl),
  ];
  const completedCount = completedSteps.filter(Boolean).length;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      {/* Hero Banner Summary */}
      <section className="rounded-2xl bg-[#12121B] border border-white/[0.08] overflow-hidden">
        <div className={`h-28 bg-gradient-to-r ${accent.gradientClass} relative`}>
          {profile.bannerUrl && (
            <img
              key="home-banner-img"
              src={profile.bannerUrl}
              alt="Your profile banner"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#12121B] via-[#12121B]/45 to-transparent" />
        </div>

        <div className="px-6 pb-6 -mt-8 relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            {profile.avatarUrl ? (
              <img
                key="home-avatar-img"
                src={profile.avatarUrl}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border-2 border-[#12121B] bg-zinc-900 shrink-0"
              />
            ) : (
              <div
                key="home-avatar-fallback"
                translate="no"
                className="notranslate w-16 h-16 rounded-2xl bg-purple-600/30 border-2 border-[#12121B] flex items-center justify-center font-display text-lg font-bold text-purple-200 shrink-0"
              >
                <span>{profile.displayName.slice(0, 2).toUpperCase()}</span>
              </div>
            )}
            <div className="space-y-1">
              <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
                <span>Welcome back, </span>
                <span>{profile.displayName}</span>
              </h1>
              <p className="text-sm text-zinc-400">
                <span translate="no" className="notranslate font-mono text-zinc-300">
                  @{profile.username}
                </span>
                <span className="mx-2" aria-hidden="true">
                  ·
                </span>
                <span translate="no" className="notranslate">
                  {account.email}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
          >
            <span>Customize profile</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Core Workspace Status Grid (Single Elevation, Hairline Separated) */}
      <section className="grid md:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">Profile readiness</span>
              <User className="w-4 h-4 text-purple-400" />
            </div>
            <p className="font-display text-2xl font-semibold text-white tabular-nums">
              <span translate="no" className="notranslate">
                {completedCount} / {completedSteps.length}
              </span>
            </p>
            <p className="text-sm text-zinc-400">
              <span key={hasBio ? 'bio-ready' : 'bio-missing'}>
                {hasBio
                  ? 'Your display name, handle, bio, and media presets are configured.'
                  : 'Add a short biography so future friends recognize your profile.'}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-400 hover:text-purple-300 transition-colors self-start"
          >
            <span>Open profile editor</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">Notifications</span>
              <Bell className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="font-display text-2xl font-semibold text-white tabular-nums">
              <span translate="no" className="notranslate">
                {unreadNotifications}
              </span>
              <span> unread</span>
            </p>
            <p className="text-sm text-zinc-400">
              <span>Account activity and security notices are synced in real time.</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('notifications')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-400 hover:text-purple-300 transition-colors self-start"
          >
            <span>View notifications</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-400">Account protection</span>
              <Lock className="w-4 h-4 text-blue-400" />
            </div>
            <p className="font-display text-2xl font-semibold text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>Verified</span>
            </p>
            <p className="text-sm text-zinc-400">
              <span>Private account data is isolated from public profile reads.</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-purple-400 hover:text-purple-300 transition-colors self-start"
          >
            <span>Review security settings</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>

      {/* Architecture Roadmap Overview (Honest Unbuilt Module Status) */}
      <section className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-5">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-white">
            <span>Messaging architecture roadmap</span>
          </h2>
          <p className="text-sm text-zinc-400">
            <span>
              Core identity and profile persistence are active. Messaging, social connections, and
              calling modules will launch in sequential stages.
            </span>
          </p>
        </div>

        <div className="divide-y divide-white/[0.07]">
          {[
            {
              route: 'friends' as DashboardRouteId,
              title: 'Friends & Requests',
              detail: 'Username discovery and directional friendship graph · Stage 2',
            },
            {
              route: 'messages' as DashboardRouteId,
              title: 'Direct Messages',
              detail: 'Private 1-on-1 threads, audio notes, stickers, and file sharing · Stage 2',
            },
            {
              route: 'global-chat' as DashboardRouteId,
              title: 'Global Chat & Groups',
              detail: 'Real-time public lounge and invite-only group rooms · Stage 3',
            },
            {
              route: 'calls' as DashboardRouteId,
              title: 'Voice & Video Calls',
              detail: 'WebRTC peer-to-peer calling and media rooms · Stage 4',
            },
          ].map((item) => (
            <div
              key={item.route}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-medium text-zinc-100">
                  <span>{item.title}</span>
                </p>
                <p className="text-xs text-zinc-400">
                  <span>{item.detail}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(item.route)}
                className="text-xs font-medium text-purple-400 hover:text-purple-300 transition-colors self-start sm:self-center whitespace-nowrap"
              >
                <span>Inspect architecture</span>
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
