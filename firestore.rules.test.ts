import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('firestore.rules enforces default deny and zero admin roles', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.equal(/\bisAdmin\s*\(/i.test(rulesContent), false);
  assert.equal(/\/admins\//.test(rulesContent), false);
});

test('firestore.rules isolates PII in /users/{userId} with list denied', () => {
  assert.match(rulesContent, /match \/users\/\{userId\} \{[\s\S]*allow get: if isValidId\(userId\) && isOwner\(userId\);[\s\S]*allow list: if false;/);
});

test('firestore.rules validates all entity shapes and enforces email verification on writes', () => {
  for (const helper of [
    'isValidUser',
    'isValidProfile',
    'isValidUsernameReservation',
    'isValidFriendship',
    'isValidNotification',
  ]) {
    assert.ok(rulesContent.includes(`function ${helper}(data)`), `Missing ${helper}`);
  }
  assert.ok(rulesContent.includes('request.auth.token.email_verified == true'));
});

test('firestore.rules enforces resource.data checks on all allow list blocks', () => {
  const listBlocks = rulesContent.match(/allow list:[^;]+;/g) ?? [];
  assert.ok(listBlocks.length >= 4);
  for (const block of listBlocks) {
    assert.ok(
      block.includes('if false;') || block.includes('resource.data.'),
      `Unsafe allow list rule found: ${block}`,
    );
  }
});
