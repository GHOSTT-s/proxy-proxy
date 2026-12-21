# Security Specification — LocalProxy Console

## 1. Data Invariants
1. **Strict Owner Isolation (PII & Configs)**: Every document under `/users/{userId}/profile/{profileId}` and `/users/{userId}/proxyConfigs/{configId}` can only be read, listed, created, updated, or deleted by the verified Firebase Auth user whose UID equals `userId` (`request.auth.uid == userId && request.auth.token.email_verified == true`) and whose `ownerId` field equals `request.auth.uid`.
2. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt` and `updatedAt` must equal `request.time`.
3. **Bounded Payloads**: All strings enforce explicit `.size()` bounds; `port` is strictly `1..65535`; `timeoutSeconds` is strictly `3..120`; `logLevel` is allowlisted (`DEBUG`, `INFO`, `WARNING`, `ERROR`); `upstreams` is a list bounded to `<= 25` entries.
4. **No Shadow Fields**: Both `create` (`hasAll` + `hasOnly`) and `update` (`affectedKeys().hasOnly(...)`) reject unexpected keys.
5. **Path Hardening**: Single-document operations validate `userId`, `profileId`, and `configId` with `isValidId()`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated profile read**: `GET /users/alice/profile/main` with `auth = null`.
2. **Cross-user profile read (PII leak)**: `GET /users/alice/profile/main` with `auth.uid = "bob"`, `email_verified = true`.
3. **Unverified email write**: `SET /users/alice/profile/main` with `auth.uid = "alice"`, `email_verified = false`.
4. **Identity spoofing on create**: `SET /users/alice/proxyConfigs/default` with `{ ownerId: "bob", ... }` as `alice`.
5. **Shadow field injection on create**: `SET /users/alice/proxyConfigs/default` adding `{ isAdmin: true }`.
6. **Shadow field injection on update**: `UPDATE /users/alice/proxyConfigs/default` adding `{ role: "superadmin" }`.
7. **Owner reassignment on update**: `UPDATE /users/alice/proxyConfigs/default` changing `ownerId` from `"alice"` to `"bob"`.
8. **Client timestamp forgery**: `SET /users/alice/proxyConfigs/default` with `createdAt: "2020-01-01T00:00:00Z"`.
9. **Invalid port value poisoning**: `UPDATE /users/alice/proxyConfigs/default` with `{ port: 99999 }`.
10. **Unbounded array poisoning**: `UPDATE /users/alice/proxyConfigs/default` with `upstreams` containing 26 entries.
11. **Invalid document ID poisoning**: `SET /users/alice/proxyConfigs/bad$id!with*symbols` with valid fields.
12. **Cross-user list query**: `LIST /users/alice/proxyConfigs` with `auth.uid = "bob"`, `email_verified = true`.
