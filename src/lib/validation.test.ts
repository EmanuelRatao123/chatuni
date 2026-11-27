import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registerSchema,
  loginSchema,
  profileUpdateSchema,
  isSafeImageUrl,
  normalizeUsername,
} from './validation';
import { detectStorageStatus, uploadIntentSchema } from './storageAdapter';
import { isProtectedPath, routeFromPath, DASHBOARD_NAV_ITEMS } from './navigation';

test('normalizeUsername trims and lowercases handles', () => {
  assert.equal(normalizeUsername('  Alice_01  '), 'alice_01');
});

test('registerSchema enforces password confirmation and username constraints', () => {
  const valid = registerSchema.safeParse({
    username: 'ChatUser_9',
    email: 'User@Example.com',
    password: 'StrongPassword1',
    confirmPassword: 'StrongPassword1',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.username, 'chatuser_9');
    assert.equal(valid.data.email, 'user@example.com');
  }

  const mismatch = registerSchema.safeParse({
    username: 'chatuser_9',
    email: 'user@example.com',
    password: 'StrongPassword1',
    confirmPassword: 'DifferentPassword1',
  });
  assert.equal(mismatch.success, false);

  const badUsername = registerSchema.safeParse({
    username: 'ab',
    email: 'user@example.com',
    password: 'StrongPassword1',
    confirmPassword: 'StrongPassword1',
  });
  assert.equal(badUsername.success, false);
});

test('loginSchema accepts either email or username', () => {
  assert.equal(
    loginSchema.safeParse({ identifier: 'alice_01', password: 'Secret123' }).success,
    true,
  );
  assert.equal(
    loginSchema.safeParse({ identifier: 'alice@example.com', password: 'Secret123' }).success,
    true,
  );
  assert.equal(
    loginSchema.safeParse({ identifier: 'a!', password: 'Secret123' }).success,
    false,
  );
});

test('isSafeImageUrl blocks javascript:, data:, http:, and private network hosts', () => {
  assert.equal(isSafeImageUrl(''), true);
  assert.equal(isSafeImageUrl('/src/assets/images/chatuni_avatar_prism_1795813698500.jpg'), true);
  assert.equal(isSafeImageUrl('https://cdn.example.com/avatar.png'), true);
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeImageUrl('http://cdn.example.com/avatar.png'), false);
  assert.equal(isSafeImageUrl('https://127.0.0.1/secret'), false);
  assert.equal(isSafeImageUrl('https://169.254.169.254/latest/meta-data'), false);
});

test('profileUpdateSchema validates bio length and accent color enum', () => {
  const ok = profileUpdateSchema.safeParse({
    displayName: 'Elena Vance',
    username: 'elena_v',
    bio: 'Building real-time social spaces.',
    avatarUrl: '/src/assets/images/chatuni_avatar_prism_1795813698500.jpg',
    bannerUrl: '',
    accentColor: 'violet',
  });
  assert.equal(ok.success, true);

  const tooLongBio = profileUpdateSchema.safeParse({
    displayName: 'Elena Vance',
    username: 'elena_v',
    bio: 'x'.repeat(281),
    avatarUrl: '',
    bannerUrl: '',
    accentColor: 'purple',
  });
  assert.equal(tooLongBio.success, false);
});

test('detectStorageStatus reports unconfigured when no credentials are set', () => {
  const status = detectStorageStatus({});
  assert.equal(status.configured, false);
  assert.equal(status.provider, 'none');

  const blob = detectStorageStatus({ BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_test' });
  assert.equal(blob.configured, true);
  assert.equal(blob.provider, 'vercel-blob');

  const badUpload = uploadIntentSchema.safeParse({
    kind: 'avatar',
    filename: '../evil.png',
    contentType: 'image/png',
    sizeBytes: 1024,
  });
  assert.equal(badUpload.success, false);
});

test('navigation helpers identify protected dashboard routes accurately', () => {
  assert.equal(DASHBOARD_NAV_ITEMS.length, 9);
  assert.equal(isProtectedPath('/dashboard'), true);
  assert.equal(isProtectedPath('/dashboard/profile'), true);
  assert.equal(isProtectedPath('/login'), false);
  assert.equal(routeFromPath('/dashboard/notifications'), 'notifications');
  assert.equal(routeFromPath('/dashboard/unknown'), 'home');
});
