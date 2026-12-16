# Security Specification (`playerProgress`)

## 1. Data Invariants
- Every document under `/playerProgress/{userId}` belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
- `ownerId` must equal `request.auth.uid` on create and remain immutable forever (`incoming().ownerId == existing().ownerId`).
- `createdAt` must equal `request.time` on create and remain immutable forever (`incoming().createdAt == existing().createdAt`).
- `updatedAt` must equal `request.time` on both create and update.
- All array fields are bounded (`size() <= max`) and element-type guarded when non-empty.
- `stats` must be a valid map with exact allowed keys, non-negative integer counters, and bounded `wonDecks`/`wonStakes` lists.
- Blanket `list` queries are denied (`allow list: if false;`), preventing enumeration of user IDs.

## 2. The "Dirty Dozen" Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read or write to `/playerProgress/userA`.
2. Unverified email (`email_verified: false`) writing to `/playerProgress/userA`.
3. Cross-user read: `userB` calling `get` on `/playerProgress/userA`.
4. Cross-user write: `userB` calling `create`/`update` on `/playerProgress/userA` even with `ownerId: "userB"`.
5. Identity spoofing on create: `userA` writing `/playerProgress/userA` with `ownerId: "userB"`.
6. Ghost/shadow field injection on create: adding `isAdmin: true` to `/playerProgress/userA`.
7. Owner tampering on update: `userA` attempting to change `ownerId` or `createdAt`.
8. Client-spoofed timestamp: `userA` sending a literal timestamp instead of `request.time` for `createdAt` or `updatedAt`.
9. Collection scraping: `userA` executing a `list` query on `/playerProgress`.
10. Resource poisoning: sending a 1.5KB string as `userId` or `ownerId`, or >200 items in `unlockedJokers`.
11. Type confusion in `stats`: setting `stats.runsWon: "999"` or `stats.handsPlayed: -5`.
12. Unexpected key inside `stats`: adding `stats.hackedFlag: true`.
