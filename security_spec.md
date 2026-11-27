# Chatuni 2.0 Security Specification

## 1. Data Invariants
1. **PII Isolation**: Private account emails live strictly in `/users/{userId}` and are readable only when `request.auth.uid == userId`. Public `/profiles/{userId}` documents contain zero PII (`email`, `phone`, `address`).
2. **No Administrative Roles**: No `admin`, `moderator`, `role`, or `isAdmin` fields or collections exist in this initial release.
3. **Username Uniqueness**: Every `/usernames/{username}` reservation document enforces `^[a-z0-9_]{3,24}$`, prevents overwrites via `!exists(...)` on create, and binds `uid == request.auth.uid`.
4. **Immutable Ownership & Temporal Integrity**: `uid`, `requesterId`, `addresseeId`, and `createdAt` cannot change after creation. Timestamps must equal `request.time`.
5. **Action-Based Updates & Terminal States**: Friendship updates are split into `Accept` and `Decline` transitions on `pending` records; `declined` friendships are locked from further status edits.

## 2. Dirty Dozen Adversarial Payloads
1. **Cross-user PII read**: User B attempts `get(/users/userA)`. Expected: `PERMISSION_DENIED`.
2. **User collection list scrape**: User B attempts `list(/users)`. Expected: `PERMISSION_DENIED`.
3. **Shadow admin field on user create**: User A creates `/users/userA` with `{ ..., isAdmin: true }`. Expected: `PERMISSION_DENIED` (`hasOnly` rejects).
4. **Shadow role field on profile update**: User A updates `/profiles/userA` with `{ role: 'admin' }`. Expected: `PERMISSION_DENIED` (`affectedKeys().hasOnly(...)` rejects).
5. **Identity spoofing on profile create**: User B creates `/profiles/userA` with `uid: userA`. Expected: `PERMISSION_DENIED`.
6. **Username hijack**: User B attempts `create(/usernames/alice)` when `/usernames/alice` already exists. Expected: `PERMISSION_DENIED`.
7. **Oversized bio / Resource poisoning**: User A updates `/profiles/userA` with `bio` > 280 chars. Expected: `PERMISSION_DENIED`.
8. **Invalid document ID injection**: User A targets `/notifications/../../evil` or 200-char ID. Expected: `PERMISSION_DENIED` (`isValidId` rejects).
9. **Client-forged timestamp**: User A creates `/profiles/userA` with `createdAt: '2020-01-01T00:00:00Z'` instead of `request.time`. Expected: `PERMISSION_DENIED`.
10. **Unauthorized notification read**: User B attempts `list(/notifications)` without `where('userId', '==', userB)`. Expected: `PERMISSION_DENIED`.
11. **Self-friendship spoofing**: User A creates `/friendships/f1` with `requesterId: userB`. Expected: `PERMISSION_DENIED`.
12. **Terminal state bypass**: User B updates `/friendships/f1` from `declined` back to `accepted`. Expected: `PERMISSION_DENIED`.
