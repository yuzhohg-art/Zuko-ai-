# ZUKO AI — Firestore Security Specification

## Data Invariants
1. **Strict Private Ownership**: Every user profile (`/users/{userId}`), conversation profile (`/users/{userId}/conversations/{conversationId}`), and message turn (`/users/{userId}/conversations/{conversationId}/messages/{messageId}`) is strictly owned by the verified authenticated user matching `{userId}`.
2. **No Enumeration / No Blanket Reads**: Listing `/users` is denied. Listing `/users/{userId}/conversations` and `messages` requires `resource.data.ownerId == request.auth.uid` AND `userId == request.auth.uid`.
3. **Immutable Identity & Temporal Integrity**: `uid`, `ownerId`, and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
4. **No Shadow Fields / Volumetric Bounds**: Every `create` verifies `hasAll` + `hasOnly`. Every `update` verifies `isValid*()` and `affectedKeys().hasOnly(...)`. Every string has a strict `.size()` upper bound, and every list is strictly bounded (`likedTones <= 10`, `dislikedTones <= 10`, `suggestedReplies <= 8`).
5. **No Raw Media Blobs**: Images are processed in-memory via the server endpoint and never stored in Firestore documents.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-user profile read**: User B attempts `get /users/userA`.
2. **User directory scraping**: Any user attempts `list /users`.
3. **Shadow field injection on profile create**: User A creates `/users/userA` with extra `isAdmin: true`.
4. **Unverified email write**: Token with `email_verified: false` writes `/users/userA`.
5. **Identity spoofing on profile create**: User A creates `/users/userA` with `uid: "userB"`.
6. **Client-forged timestamp**: User A creates a conversation with `createdAt: "2020-01-01T00:00:00Z"`.
7. **Oversized string poisoning**: User A writes `styleNotes` with 5000 characters (`max 300`).
8. **ID poisoning**: User A creates conversation with 200-char ID or invalid characters (`$bad$id`).
9. **Owner mutation on update**: User A updates a conversation changing `ownerId` to `"userB"`.
10. **Unbounded array injection**: User A updates `likedTones` with 50 entries (`max 10`).
11. **Orphaned message creation**: User A creates a message under a nonexistent `conversationId`.
12. **Cross-user list query**: User B runs `list /users/userA/conversations` even with matching query filters.
