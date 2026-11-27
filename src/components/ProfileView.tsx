import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  HardDrive,
  Image as ImageIcon,
  Save,
  Upload,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  checkUsernameAvailable,
  updateUserProfile,
  type UserAccountRecord,
  type UserProfileRecord,
} from '../lib/firestoreService';
import {
  ACCENT_THEME_MAP,
  BUILTIN_AVATAR_PRESETS,
  BUILTIN_BANNER_PRESETS,
} from '../lib/navigation';
import type { StorageProviderStatus } from '../lib/storageAdapter';
import {
  ACCENT_COLORS,
  extractFieldErrors,
  normalizeUsername,
  profileUpdateSchema,
  type AccentColor,
} from '../lib/validation';

interface ProfileViewProps {
  firebaseUser: FirebaseUser;
  account: UserAccountRecord;
  profile: UserProfileRecord;
  storageStatus: StorageProviderStatus | null;
  onProfileSaved: () => Promise<void>;
}

export function ProfileView({
  firebaseUser,
  account,
  profile,
  storageStatus,
  onProfileSaved,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState(profile.bannerUrl);
  const [accentColor, setAccentColor] = useState<AccentColor>(profile.accentColor);

  const [usernameCheckMsg, setUsernameCheckMsg] = useState<string | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [storageProbeMsg, setStorageProbeMsg] = useState<string | null>(null);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [bannerBroken, setBannerBroken] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingUploadKind, setPendingUploadKind] = useState<'avatar' | 'banner'>('avatar');
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setBio(profile.bio);
    setAvatarUrl(profile.avatarUrl);
    setBannerUrl(profile.bannerUrl);
    setAccentColor(profile.accentColor);
    setAvatarBroken(false);
    setBannerBroken(false);
  }, [profile]);

  const activeTheme = ACCENT_THEME_MAP[accentColor] ?? ACCENT_THEME_MAP.purple;

  async function handleCheckUsername() {
    setUsernameCheckMsg(null);
    setFieldErrors((prev) => ({ ...prev, username: '' }));
    const clean = normalizeUsername(username);
    if (clean === profile.username) {
      setUsernameCheckMsg(`@${clean} is your current handle.`);
      return;
    }
    setCheckingUsername(true);
    try {
      const free = await checkUsernameAvailable(clean);
      if (!isMountedRef.current) return;

      if (free) {
        setUsernameCheckMsg(`@${clean} is available.`);
      } else {
        setFieldErrors((prev) => ({ ...prev, username: `@${clean} is already taken.` }));
      }
    } catch (err) {
      if (isMountedRef.current) {
        setFieldErrors((prev) => ({
          ...prev,
          username: err instanceof Error ? err.message : 'Unable to check username.',
        }));
      }
    } finally {
      if (isMountedRef.current) {
        setCheckingUsername(false);
      }
    }
  }

  function triggerStorageUpload(kind: 'avatar' | 'banner') {
    setPendingUploadKind(kind);
    setStorageProbeMsg(null);
    fileInputRef.current?.click();
  }

  async function handleFileSelected(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStorageProbeMsg(null);
    try {
      const token = await firebaseUser.getIdToken();
      const res = await fetch('/api/storage/upload-intent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'chatuni-client',
        },
        body: JSON.stringify({
          kind: pendingUploadKind,
          filename: file.name,
          contentType: file.type,
          sizeBytes: file.size,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (isMountedRef.current) {
        setStorageProbeMsg(
          body.error ||
            'External file storage is not configured. Use a built-in studio preset or a verified HTTPS URL below.',
        );
      }
    } catch {
      if (isMountedRef.current) {
        setStorageProbeMsg('Unable to reach storage validation endpoint.');
      }
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setFieldErrors({});
    setSaveError(null);
    setSaveSuccess(null);

    const parsed = profileUpdateSchema.safeParse({
      displayName,
      username,
      bio,
      avatarUrl,
      bannerUrl,
      accentColor,
    });
    if (!parsed.success) {
      setFieldErrors(extractFieldErrors(parsed.error));
      return;
    }

    setSaving(true);
    try {
      const token = await firebaseUser.getIdToken();
      const validationRes = await fetch('/api/profile/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Requested-With': 'chatuni-client',
        },
        body: JSON.stringify(parsed.data),
      });

      const validationBody = await validationRes.json().catch(() => ({}));
      if (!isMountedRef.current) return;

      if (!validationRes.ok) {
        if (validationBody.fieldErrors) {
          setFieldErrors(validationBody.fieldErrors);
        }
        setSaveError(validationBody.error || 'Server rejected profile payload.');
        return;
      }

      await updateUserProfile({
        uid: firebaseUser.uid,
        currentUsername: profile.username,
        input: validationBody.normalized ?? parsed.data,
      });

      await onProfileSaved();
      if (isMountedRef.current) {
        setSaveSuccess('Profile updated and saved to database.');
      }
    } catch (err) {
      if (isMountedRef.current) {
        setSaveError(err instanceof Error ? err.message : 'Unable to save profile changes.');
      }
    } finally {
      if (isMountedRef.current) {
        setSaving(false);
      }
    }
  }

  const createdLabel = account.createdAt
    ? account.createdAt.toDate().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : 'Recently created';

  const previewHandle = normalizeUsername(username) || profile.username;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-semibold text-white tracking-tight">
          <span>Profile customization</span>
        </h1>
        <p className="text-sm text-zinc-400">
          <span>Update your public identity, handle, biography, visuals, and accent color.</span>
        </p>
      </div>

      {/* Live Preview Card */}
      <section
        aria-label="Live profile preview"
        className={`rounded-2xl bg-[#12121B] border overflow-hidden transition-colors ${activeTheme.ringClass}`}
      >
        <div className={`h-40 sm:h-48 relative bg-gradient-to-br ${activeTheme.gradientClass}`}>
          {bannerUrl && !bannerBroken && (
            <img
              key="profile-banner-img"
              src={bannerUrl}
              alt="Profile banner preview"
              referrerPolicy="no-referrer"
              onError={() => setBannerBroken(true)}
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#12121B] via-[#12121B]/30 to-transparent" />
        </div>

        <div className="px-6 pb-6 -mt-12 relative space-y-3">
          <div className="flex items-end justify-between gap-4">
            {avatarUrl && !avatarBroken ? (
              <img
                key="profile-avatar-img"
                src={avatarUrl}
                alt={`${displayName || username} avatar preview`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarBroken(true)}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-[#12121B] bg-zinc-900"
              />
            ) : (
              <div
                key="profile-avatar-fallback"
                translate="no"
                className="notranslate w-24 h-24 rounded-2xl border-4 border-[#12121B] bg-purple-600/25 flex items-center justify-center font-display text-2xl font-bold text-purple-200"
              >
                <span>{(displayName || username || 'CU').slice(0, 2).toUpperCase()}</span>
              </div>
            )}

            <span className={`text-xs font-medium ${activeTheme.badgeTextClass}`}>
              <span>{activeTheme.label}</span>
              <span> accent</span>
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="font-display text-xl font-semibold text-white">
              <span key={displayName.trim() ? 'custom-name' : 'placeholder-name'}>
                {displayName.trim() || 'Display Name'}
              </span>
            </h2>
            <p translate="no" className="notranslate text-sm font-mono text-zinc-400">
              @{previewHandle}
            </p>
          </div>

          <p className="text-sm text-zinc-300 max-w-2xl leading-relaxed">
            <span key={bio.trim() ? 'custom-bio' : 'placeholder-bio'}>
              {bio.trim() || 'No biography added yet.'}
            </span>
          </p>
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Main Customization Form */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-8 rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-6"
        >
          {saveError && (
            <div
              key="profile-save-error"
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-950/40 border border-rose-500/30 text-sm text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{saveError}</span>
            </div>
          )}

          {saveSuccess && (
            <div
              key="profile-save-success"
              role="status"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-sm text-emerald-200"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{saveSuccess}</span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="profile-display-name" className="block text-sm font-medium text-zinc-200">
                <span>Display name</span>
              </label>
              <input
                id="profile-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={40}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 text-sm text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
              />
              {fieldErrors.displayName && (
                <p key="err-display-name" className="text-xs text-rose-400">
                  <span>{fieldErrors.displayName}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-username" className="block text-sm font-medium text-zinc-200">
                <span>Username</span>
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <span
                    translate="no"
                    className="notranslate text-sm font-mono text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  >
                    @
                  </span>
                  <input
                    id="profile-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setUsernameCheckMsg(null);
                    }}
                    className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 text-sm font-mono text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleCheckUsername}
                  disabled={checkingUsername}
                  className="px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-200 whitespace-nowrap shrink-0"
                >
                  <span key={checkingUsername ? 'checking-username' : 'check-username'}>
                    {checkingUsername ? 'Checking...' : 'Check'}
                  </span>
                </button>
              </div>
              {fieldErrors.username && (
                <p key="err-username" className="text-xs text-rose-400">
                  <span>{fieldErrors.username}</span>
                </p>
              )}
              {usernameCheckMsg && !fieldErrors.username && (
                <p key="msg-username-ok" className="text-xs text-emerald-400">
                  <span>{usernameCheckMsg}</span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="profile-bio" className="block text-sm font-medium text-zinc-200">
                <span>Biography</span>
              </label>
              <span translate="no" className="notranslate text-xs font-mono tabular-nums text-zinc-500">
                {bio.length} / 280
              </span>
            </div>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={280}
              placeholder="Share what you are working on or your interests."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 resize-none"
            />
            {fieldErrors.bio && (
              <p key="err-bio" className="text-xs text-rose-400">
                <span>{fieldErrors.bio}</span>
              </p>
            )}
          </div>

          {/* Accent Color Selector */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.07]">
            <span className="block text-sm font-medium text-zinc-200">Profile accent color</span>
            <div className="flex flex-wrap gap-2.5">
              {ACCENT_COLORS.map((colorKey) => {
                const theme = ACCENT_THEME_MAP[colorKey];
                const selected = accentColor === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => setAccentColor(colorKey)}
                    aria-pressed={selected}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'bg-white/[0.08] border-purple-400/60 text-white'
                        : 'bg-[#0B0B11] border-white/10 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full ${theme.swatchClass}`} />
                    <span>{theme.label}</span>
                    {selected && <Check key="accent-check" className="w-3.5 h-3.5 text-purple-300" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Avatar & Banner Media Controls */}
          <div className="space-y-5 pt-2 border-t border-white/[0.07]">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="profile-avatar-url" className="text-sm font-medium text-zinc-200">
                  <span>Profile picture</span>
                </label>
                <button
                  type="button"
                  onClick={() => triggerStorageUpload('avatar')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-purple-400 hover:text-purple-300"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload image file</span>
                </button>
              </div>
              <input
                id="profile-avatar-url"
                type="text"
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarUrl(e.target.value);
                  setAvatarBroken(false);
                }}
                placeholder="https://... or select a preset below"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
              />
              {fieldErrors.avatarUrl && (
                <p key="err-avatar-url" className="text-xs text-rose-400">
                  <span>{fieldErrors.avatarUrl}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {BUILTIN_AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setAvatarUrl(preset.url);
                      setAvatarBroken(false);
                    }}
                    className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      avatarUrl === preset.url
                        ? 'border-purple-500/60 bg-purple-600/15 text-purple-200'
                        : 'border-white/10 bg-[#0B0B11] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="profile-banner-url" className="text-sm font-medium text-zinc-200">
                  <span>Profile banner</span>
                </label>
                <button
                  type="button"
                  onClick={() => triggerStorageUpload('banner')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-purple-400 hover:text-purple-300"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload banner file</span>
                </button>
              </div>
              <input
                id="profile-banner-url"
                type="text"
                value={bannerUrl}
                onChange={(e) => {
                  setBannerUrl(e.target.value);
                  setBannerBroken(false);
                }}
                placeholder="https://... or select a preset below"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B11] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
              />
              {fieldErrors.bannerUrl && (
                <p key="err-banner-url" className="text-xs text-rose-400">
                  <span>{fieldErrors.bannerUrl}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {BUILTIN_BANNER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setBannerUrl(preset.url);
                      setBannerBroken(false);
                    }}
                    className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                      bannerUrl === preset.url
                        ? 'border-purple-500/60 bg-purple-600/15 text-purple-200'
                        : 'border-white/10 bg-[#0B0B11] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelected}
              className="hidden"
              aria-hidden="true"
            />

            {storageProbeMsg && (
              <div
                key="storage-probe-msg"
                role="status"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-950/30 border border-amber-500/30 text-xs text-amber-200 leading-relaxed"
              >
                <HardDrive className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{storageProbeMsg}</span>
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60 text-white text-sm font-medium transition-all"
            >
              <Save className="w-4 h-4" />
              <span key={saving ? 'saving-profile' : 'save-profile'}>
                {saving ? 'Saving changes...' : 'Save profile'}
              </span>
            </button>
          </div>
        </form>

        {/* Right Side: Account Metadata & Storage Status */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">
              <span>Account information</span>
            </h3>
            <dl className="space-y-3 text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-zinc-500">Email address (private)</dt>
                <dd translate="no" className="notranslate text-zinc-200 break-all">
                  {account.email}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-zinc-500">Account ID</dt>
                <dd translate="no" className="notranslate font-mono text-xs text-zinc-400 break-all">
                  {account.uid}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-zinc-500">Member since</dt>
                <dd className="text-zinc-200 tabular-nums">
                  <span>{createdLabel}</span>
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-zinc-500">Email verification</dt>
                <dd className="text-zinc-200">
                  <span key={firebaseUser.emailVerified ? 'email-verified' : 'email-pending'}>
                    {firebaseUser.emailVerified ? 'Verified' : 'Pending verification'}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-2xl bg-[#12121B] border border-white/[0.08] p-6 space-y-3">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-purple-400" />
              <h3 className="font-display text-base font-semibold text-white">
                <span>External file storage</span>
              </h3>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              <span key={storageStatus?.configured ? 'storage-configured' : 'storage-unconfigured'}>
                {storageStatus?.configured
                  ? storageStatus.message
                  : 'Binary avatar and banner uploads require configuring BLOB_READ_WRITE_TOKEN or S3 credentials. Until configured, preset studio artwork and verified HTTPS image URLs remain available.'}
              </span>
            </p>
            <p className="text-xs font-mono text-zinc-500">
              <span>Provider: </span>
              <span translate="no" className="notranslate">
                {storageStatus?.provider ?? 'none'}
              </span>
              <span> · Max 5 MB (JPEG, PNG, WebP)</span>
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
