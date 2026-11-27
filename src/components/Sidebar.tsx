import {
  Bell,
  Globe,
  Home,
  LogOut,
  MessageSquare,
  Phone,
  Settings,
  User,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { DASHBOARD_NAV_ITEMS, type DashboardRouteId } from '../lib/navigation';
import type { UserProfileRecord } from '../lib/firestoreService';
import { ModalPortal } from './ModalPortal';

interface SidebarProps {
  activeRoute: DashboardRouteId;
  onNavigate: (route: DashboardRouteId) => void;
  profile: UserProfileRecord;
  unreadNotifications: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSignOut: () => Promise<void>;
}

const ROUTE_ICONS: Record<DashboardRouteId, typeof Home> = {
  home: Home,
  messages: MessageSquare,
  friends: Users,
  'global-chat': Globe,
  groups: UsersRound,
  calls: Phone,
  notifications: Bell,
  profile: User,
  settings: Settings,
};

interface SidebarContentProps {
  activeRoute: DashboardRouteId;
  onNavigate: (route: DashboardRouteId) => void;
  profile: UserProfileRecord;
  unreadNotifications: number;
  onCloseMobile: () => void;
  onSignOut: () => Promise<void>;
}

function SidebarContent({
  activeRoute,
  onNavigate,
  profile,
  unreadNotifications,
  onCloseMobile,
  onSignOut,
}: SidebarContentProps) {
  const coreItems = DASHBOARD_NAV_ITEMS.filter((item) => item.section === 'core');
  const socialItems = DASHBOARD_NAV_ITEMS.filter((item) => item.section === 'social');
  const accountItems = DASHBOARD_NAV_ITEMS.filter((item) => item.section === 'account');

  function renderNavList(items: typeof DASHBOARD_NAV_ITEMS) {
    return items.map((item) => {
      const Icon = ROUTE_ICONS[item.id];
      const active = activeRoute === item.id;
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => {
            onNavigate(item.id);
            onCloseMobile();
          }}
          aria-current={active ? 'page' : undefined}
          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
            active
              ? 'bg-purple-600/20 text-purple-200 border border-purple-500/30'
              : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent'
          }`}
        >
          <span className="flex items-center gap-3 min-w-0">
            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-purple-400' : 'text-zinc-500'}`} />
            <span className="truncate">{item.label}</span>
          </span>
          {item.id === 'notifications' && unreadNotifications > 0 && (
            <span
              key="unread-badge"
              translate="no"
              className="notranslate font-mono text-xs tabular-nums text-purple-300"
            >
              {unreadNotifications}
            </span>
          )}
        </button>
      );
    });
  }

  return (
    <div className="flex flex-col h-full bg-[#0D0D14] border-r border-white/[0.08] w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.07] shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('home');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center">
            <span translate="no" className="notranslate font-display font-bold text-white text-sm">
              C
            </span>
          </div>
          <span
            translate="no"
            className="notranslate font-display font-semibold text-base tracking-tight text-white whitespace-nowrap"
          >
            Chatuni 2.0
          </span>
        </button>
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Chatuni primary navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">{renderNavList(coreItems)}</div>

        <div className="space-y-1.5">
          <p className="px-3 text-xs font-medium text-zinc-500">
            <span>Communication</span>
          </p>
          <div className="space-y-1">{renderNavList(socialItems)}</div>
        </div>

        <div className="space-y-1.5">
          <p className="px-3 text-xs font-medium text-zinc-500">
            <span>Account</span>
          </p>
          <div className="space-y-1">{renderNavList(accountItems)}</div>
        </div>
      </nav>

      <div className="p-3 border-t border-white/[0.07] space-y-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('profile');
            onCloseMobile();
          }}
          className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.04] transition-colors text-left"
        >
          {profile.avatarUrl ? (
            <img
              key="sidebar-avatar-img"
              src={profile.avatarUrl}
              alt={`${profile.displayName} avatar`}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-full object-cover bg-zinc-800 shrink-0"
            />
          ) : (
            <div
              key="sidebar-avatar-fallback"
              translate="no"
              className="notranslate w-9 h-9 rounded-full bg-purple-600/30 border border-purple-500/40 flex items-center justify-center text-xs font-semibold text-purple-200 shrink-0"
            >
              {profile.displayName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-zinc-100 truncate">
              <span>{profile.displayName}</span>
            </p>
            <p translate="no" className="notranslate text-xs font-mono text-zinc-400 truncate">
              @{profile.username}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );
}

export function Sidebar({
  activeRoute,
  onNavigate,
  profile,
  unreadNotifications,
  mobileOpen,
  onCloseMobile,
  onSignOut,
}: SidebarProps) {
  return (
    <>
      <aside key="desktop-sidebar" className="hidden lg:block shrink-0">
        <SidebarContent
          activeRoute={activeRoute}
          onNavigate={onNavigate}
          profile={profile}
          unreadNotifications={unreadNotifications}
          onCloseMobile={onCloseMobile}
          onSignOut={onSignOut}
        />
      </aside>

      <ModalPortal open={mobileOpen} onClose={onCloseMobile}>
        <div key="mobile-sidebar-drawer" className="fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Dismiss navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <aside className="relative z-10 h-full">
            <SidebarContent
              activeRoute={activeRoute}
              onNavigate={onNavigate}
              profile={profile}
              unreadNotifications={unreadNotifications}
              onCloseMobile={onCloseMobile}
              onSignOut={onSignOut}
            />
          </aside>
        </div>
      </ModalPortal>
    </>
  );
}
