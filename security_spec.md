# Security Specification — AuraGlass Music Firestore Rules

## 1. Data Invariants
1. Every document under `/users/{userId}` contains private PII (`email`) or private preferences and is readable/writable strictly by `request.auth.uid == userId`.
2. Every document under `/users/{userId}/savedTracks/{trackId}` must have `ownerId == userId`, matching `trackId`, valid bounded metadata strings, and server timestamp `createdAt == request.time`.
3. Every document under `/users/{userId}/playlists/{playlistId}` must have `ownerId == userId`, a bounded `name` (`1..80`), a bounded `trackIds` list (`<= 50`), and immutable `ownerId` and `createdAt`.
4. All document IDs (`userId`, `trackId`, `playlistId`) must satisfy `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
5. No shadow/unknown fields are accepted on `create` or `update`.
6. Unverified email tokens cannot perform writes (`request.auth.token.email_verified == true` or Google Sign-In verified status).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-user profile read**: User B attempts `get /users/userA` -> `PERMISSION_DENIED`.
2. **Unauthenticated read/write**: Signed-out client attempts `get/list/create` on `/users/userA/savedTracks` -> `PERMISSION_DENIED`.
3. **Identity spoofing on create**: User A creates `/users/userA/savedTracks/t1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
4. **Shadow field injection**: User A creates `/users/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Immutable field mutation**: User A updates `/users/userA/playlists/p1` changing `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
6. **Client-spoofed timestamp**: User A creates `/users/userA/savedTracks/t1` with client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
7. **ID poisoning**: User A attempts `create /users/userA/savedTracks/bad id$!` -> `PERMISSION_DENIED`.
8. **String bomb (DoW)**: User A sets `title` to a 500-char string (limit `160`) -> `PERMISSION_DENIED`.
9. **Array bomb (DoW)**: User A sets playlist `trackIds` to 60 elements (limit `50`) -> `PERMISSION_DENIED`.
10. **Invalid enum value**: User A sets `karaokeFontSize: "huge"` -> `PERMISSION_DENIED`.
11. **Out-of-range numeric**: User A sets `crossfadeSec: 99` (limit `0..12`) or `karaokeOffsetMs: 5000` (limit `-500..500`) -> `PERMISSION_DENIED`.
12. **Blanket list / collection scraping**: User B attempts `list /users` or `list /users/userA/savedTracks` -> `PERMISSION_DENIED`.
