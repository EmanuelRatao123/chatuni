import type { AccentColor } from './validation';

export type DashboardRouteId =
  | 'home'
  | 'messages'
  | 'friends'
  | 'global-chat'
  | 'groups'
  | 'calls'
  | 'notifications'
  | 'profile'
  | 'settings';

export interface NavItemConfig {
  id: DashboardRouteId;
  label: string;
  path: string;
  section: 'core' | 'social' | 'account';
  implemented: boolean;
}

export const DASHBOARD_NAV_ITEMS: readonly NavItemConfig[] = [
  { id: 'home', label: 'Home', path: '/dashboard', section: 'core', implemented: true },
  { id: 'messages', label: 'Messages', path: '/dashboard/messages', section: 'social', implemented: false },
  { id: 'friends', label: 'Friends', path: '/dashboard/friends', section: 'social', implemented: false },
  { id: 'global-chat', label: 'Global Chat', path: '/dashboard/global-chat', section: 'social', implemented: false },
  { id: 'groups', label: 'Groups', path: '/dashboard/groups', section: 'social', implemented: false },
  { id: 'calls', label: 'Calls', path: '/dashboard/calls', section: 'social', implemented: false },
  { id: 'notifications', label: 'Notifications', path: '/dashboard/notifications', section: 'account', implemented: true },
  { id: 'profile', label: 'Profile', path: '/dashboard/profile', section: 'account', implemented: true },
  { id: 'settings', label: 'Settings', path: '/dashboard/settings', section: 'account', implemented: true },
] as const;

export function isProtectedPath(pathname: string): boolean {
  return pathname === '/dashboard' || pathname.startsWith('/dashboard/');
}

export function routeFromPath(pathname: string): DashboardRouteId {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = DASHBOARD_NAV_ITEMS.find((item) => item.path === clean);
  return match ? match.id : 'home';
}

export function pathFromRoute(route: DashboardRouteId): string {
  const match = DASHBOARD_NAV_ITEMS.find((item) => item.id === route);
  return match ? match.path : '/dashboard';
}

export const ACCENT_THEME_MAP: Record<
  AccentColor,
  {
    label: string;
    swatchClass: string;
    ringClass: string;
    badgeTextClass: string;
    gradientClass: string;
  }
> = {
  purple: {
    label: 'Royal Purple',
    swatchClass: 'bg-purple-500',
    ringClass: 'ring-purple-500/40 border-purple-500/50',
    badgeTextClass: 'text-purple-300',
    gradientClass: 'from-purple-600/30 via-violet-600/20 to-transparent',
  },
  violet: {
    label: 'Electric Violet',
    swatchClass: 'bg-violet-500',
    ringClass: 'ring-violet-500/40 border-violet-500/50',
    badgeTextClass: 'text-violet-300',
    gradientClass: 'from-violet-600/30 via-indigo-600/20 to-transparent',
  },
  indigo: {
    label: 'Deep Indigo',
    swatchClass: 'bg-indigo-500',
    ringClass: 'ring-indigo-500/40 border-indigo-500/50',
    badgeTextClass: 'text-indigo-300',
    gradientClass: 'from-indigo-600/30 via-blue-600/20 to-transparent',
  },
  blue: {
    label: 'Cobalt Blue',
    swatchClass: 'bg-blue-500',
    ringClass: 'ring-blue-500/40 border-blue-500/50',
    badgeTextClass: 'text-blue-300',
    gradientClass: 'from-blue-600/30 via-indigo-600/20 to-transparent',
  },
  fuchsia: {
    label: 'Orchid Fuchsia',
    swatchClass: 'bg-fuchsia-500',
    ringClass: 'ring-fuchsia-500/40 border-fuchsia-500/50',
    badgeTextClass: 'text-fuchsia-300',
    gradientClass: 'from-fuchsia-600/30 via-purple-600/20 to-transparent',
  },
};

export interface PlannedModuleSpec {
  id: Exclude<DashboardRouteId, 'home' | 'notifications' | 'profile' | 'settings'>;
  title: string;
  stageLabel: string;
  summary: string;
  plannedCapabilities: string[];
  prerequisites: string[];
}

export const PLANNED_MODULE_SPECS: Record<PlannedModuleSpec['id'], PlannedModuleSpec> = {
  messages: {
    id: 'messages',
    title: 'Direct Messages',
    stageLabel: 'Planned for Stage 2',
    summary:
      'One-to-one private messaging with typing state, audio voice notes, custom sticker packs, and scoped file sharing.',
    plannedCapabilities: [
      'Encrypted-in-transit private conversation threads between confirmed friends',
      'Voice message recording and waveform playback',
      'Stickers and structured attachment sharing via external object storage',
    ],
    prerequisites: [
      'Friendships acceptance graph (schema prepared)',
      'External object storage provider configured for attachments and audio clips',
    ],
  },
  friends: {
    id: 'friends',
    title: 'Friends & Requests',
    stageLabel: 'Planned for Stage 2',
    summary:
      'Discover members by unique @username, send directional friend requests, and manage accepted social connections.',
    plannedCapabilities: [
      'Exact @username lookup against the public profile directory',
      'Pending, accepted, and declined request workflow (data model & security rules ready)',
      'Blocked user boundary enforcement on direct messages and calls',
    ],
    prerequisites: [
      'Active user profiles & username uniqueness registry (live in this release)',
      'Friendships collection security rules (deployed in this release)',
    ],
  },
  'global-chat': {
    id: 'global-chat',
    title: 'Global Chat',
    stageLabel: 'Planned for Stage 3',
    summary:
      'A real-time public lounge connecting active Chatuni 2.0 members across channels with rate-limited message delivery.',
    plannedCapabilities: [
      'Real-time public message stream with author profile cards',
      'Reply threading and sticker reactions',
      'Server-enforced rate limiting and spam throttling',
    ],
    prerequisites: [
      'Real-time pub/sub or WebSocket transport layer',
      'Safety and rate-limiting rules for high-frequency public writes',
    ],
  },
  groups: {
    id: 'groups',
    title: 'Group Conversations',
    stageLabel: 'Planned for Stage 3',
    summary:
      'Multi-member spaces with invite links, shared media galleries, and scoped participant permissions.',
    plannedCapabilities: [
      'Subcollection-backed group membership lists (no unbounded arrays)',
      'Group title, custom icon, and invite-only participation',
      'Shared file attachments and audio messages',
    ],
    prerequisites: [
      'Private messaging core engine (Stage 2)',
      'External object storage for group icons and shared files',
    ],
  },
  calls: {
    id: 'calls',
    title: 'Voice & Video Calls',
    stageLabel: 'Planned for Stage 4',
    summary:
      'Low-latency peer-to-peer and room-based voice and video calling built on WebRTC signaling.',
    plannedCapabilities: [
      '1-on-1 voice and HD video calls with device selection',
      'Group voice rooms with push-to-talk and mute controls',
      'Call signaling and missed-call notifications',
    ],
    prerequisites: [
      'WebRTC ICE/TURN relay configuration',
      'Real-time signaling and active friendship verification',
    ],
  },
};

export const BUILTIN_AVATAR_PRESETS = [
  {
    id: 'prism',
    label: 'Violet Prism',
    url: '/src/assets/images/chatuni_avatar_prism_1795813698500.jpg',
  },
  {
    id: 'horizon',
    label: 'Obsidian Sphere',
    url: '/src/assets/images/chatuni_avatar_horizon_1795813699291.jpg',
  },
] as const;

export const BUILTIN_BANNER_PRESETS = [
  {
    id: 'obsidian',
    label: 'Silk Obsidian',
    url: '/src/assets/images/chatuni_banner_obsidian_1795813698486.jpg',
  },
  {
    id: 'glass',
    label: 'Refracted Glass',
    url: '/src/assets/images/chatuni_auth_backdrop_1795813698416.jpg',
  },
] as const;
