import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { normalizeUsername, type AccentColor, type ProfileUpdateInput } from './validation';
import { BUILTIN_AVATAR_PRESETS, BUILTIN_BANNER_PRESETS } from './navigation';

export interface UserAccountRecord {
  uid: string;
  email: string;
  username: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserProfileRecord {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  bannerUrl: string;
  accentColor: AccentColor;
  visibility: 'public';
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserNotificationRecord {
  id: string;
  userId: string;
  type: 'welcome' | 'security' | 'profile_update' | 'system';
  title: string;
  body: string;
  read: boolean;
  createdAt: Timestamp | null;
}

export async function checkUsernameAvailable(rawUsername: string): Promise<boolean> {
  const username = normalizeUsername(rawUsername);
  const path = `usernames/${username}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', username));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchUserAccountAndProfile(uid: string): Promise<{
  account: UserAccountRecord | null;
  profile: UserProfileRecord | null;
}> {
  const userPath = `users/${uid}`;
  const profilePath = `profiles/${uid}`;
  let account: UserAccountRecord | null = null;
  let profile: UserProfileRecord | null = null;

  try {
    const userSnap = await getDoc(doc(db, 'users', uid));
    if (userSnap.exists()) {
      account = userSnap.data() as UserAccountRecord;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  try {
    const profileSnap = await getDoc(doc(db, 'profiles', uid));
    if (profileSnap.exists()) {
      profile = profileSnap.data() as UserProfileRecord;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  return { account, profile };
}

export async function claimInitialAccount(params: {
  uid: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
}): Promise<void> {
  const cleanUsername = normalizeUsername(params.username);
  const available = await checkUsernameAvailable(cleanUsername);
  if (!available) {
    throw new Error('That username is already taken. Choose another handle.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  batch.set(doc(db, 'usernames', cleanUsername), {
    uid: params.uid,
    createdAt: now,
  });

  batch.set(doc(db, 'users', params.uid), {
    uid: params.uid,
    email: params.email.trim().toLowerCase(),
    username: cleanUsername,
    createdAt: now,
    updatedAt: now,
  });

  batch.set(doc(db, 'profiles', params.uid), {
    uid: params.uid,
    username: cleanUsername,
    displayName: params.displayName.trim().slice(0, 40) || cleanUsername,
    bio: '',
    avatarUrl: params.avatarUrl?.trim() || BUILTIN_AVATAR_PRESETS[0].url,
    bannerUrl: BUILTIN_BANNER_PRESETS[0].url,
    accentColor: 'purple' as AccentColor,
    visibility: 'public',
    createdAt: now,
    updatedAt: now,
  });

  const welcomeId = `welcome_${params.uid.slice(0, 24)}`;
  batch.set(doc(db, 'notifications', welcomeId), {
    userId: params.uid,
    type: 'welcome',
    title: 'Welcome to Chatuni 2.0',
    body: 'Your account is active. Customize your display name, biography, avatar, and banner in Profile.',
    read: false,
    createdAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${params.uid}`);
  }
}

export async function updateUserProfile(params: {
  uid: string;
  currentUsername: string;
  input: ProfileUpdateInput;
}): Promise<void> {
  const newUsername = normalizeUsername(params.input.username);
  const oldUsername = normalizeUsername(params.currentUsername);
  const usernameChanged = newUsername !== oldUsername;

  if (usernameChanged) {
    const available = await checkUsernameAvailable(newUsername);
    if (!available) {
      throw new Error('That username is already taken by another account.');
    }
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  if (usernameChanged) {
    batch.delete(doc(db, 'usernames', oldUsername));
    batch.set(doc(db, 'usernames', newUsername), {
      uid: params.uid,
      createdAt: now,
    });
    batch.update(doc(db, 'users', params.uid), {
      username: newUsername,
      updatedAt: now,
    });
    batch.update(doc(db, 'profiles', params.uid), {
      displayName: params.input.displayName.trim(),
      username: newUsername,
      bio: params.input.bio.trim(),
      avatarUrl: params.input.avatarUrl.trim(),
      bannerUrl: params.input.bannerUrl.trim(),
      accentColor: params.input.accentColor,
      updatedAt: now,
    });
  } else {
    batch.update(doc(db, 'profiles', params.uid), {
      displayName: params.input.displayName.trim(),
      bio: params.input.bio.trim(),
      avatarUrl: params.input.avatarUrl.trim(),
      bannerUrl: params.input.bannerUrl.trim(),
      accentColor: params.input.accentColor,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${params.uid}`);
  }
}

export function subscribeUserNotifications(
  uid: string,
  onData: (items: UserNotificationRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'notifications'),
    where('userId', '==', uid),
    limit(30),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: UserNotificationRecord[] = snapshot.docs
        .map((docSnap) => ({
          id: docSnap.id,
          ...(docSnap.data() as Omit<UserNotificationRecord, 'id'>),
        }))
        .sort((a, b) => {
          const aMs = a.createdAt ? a.createdAt.toMillis() : 0;
          const bMs = b.createdAt ? b.createdAt.toMillis() : 0;
          return bMs - aMs;
        });
      onData(items);
    },
    (error) => {
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    },
  );
}

export async function markNotificationAsRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeNotification(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
