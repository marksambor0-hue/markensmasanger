# MARKENS security audit — Firebase Realtime Database

**Audit date:** 2026-12-11  
**Reviewed ref:** `main` at `0b3171804e0619a73352f0daaf3dbe09afbfe444`  
**Scope:** repository source only; no Firebase console, production database, Netlify deployment, or live traffic access was used.

## Executive summary

The checked-in `database.rules.json` currently contains broad public reads and write rules that do not bind operations to an authenticated Firebase identity. This is a confirmed source-code finding, not a live penetration-test result.

The most serious examples in the reviewed file are:

- `/accounts`: root and user records are readable without authentication; per-user writes are granted by `newData.exists()`, which is not an identity/ownership check.
- `/channels_v22`, `/friends_v22`, `/friend_requests_v24`, `/voiceRooms_v22`, `/voice_rooms_v24`, `/webrtc_sig_v28`, `/dm_calls_v25`, `/watchparty_v24`, `/groups_v29`, `/group_invites_v29`, `/blocks_v31`, `/vortex_roles_v30`, `/user_prefs_v26`, `/typing_v24`, `/feedback_board`, and `/ota_update`: the checked-in rules include public reads and/or write expressions such as `newData.exists() || !newData.exists()`. That expression is true for both existing and missing data, so it does not restrict writes or deletes.

The rules file has root `.read: false` and `.write: false`, but deeper child rules explicitly grant access. Realtime Database rules cascade: a grant at a parent cannot be revoked by a more restrictive child rule.

## Why no production rules were changed

The repository README explicitly says that legacy clients depend on the existing rules and that simply closing them would break compatibility. Applying restrictive rules before migrating clients would likely break login, chat synchronization, presence, signaling, and other features. This PR therefore adds documentation and a static regression guard only. It does **not** change `database.rules.json`, production data, or the deployed app.

## Required remediation sequence

1. **Inventory and data classification.** Map each client operation to its database path, owner, group membership, and required fields.
2. **Identity migration.** Move sign-in to Firebase Authentication. Store a stable `auth.uid` on account records; never authorize using a nickname or renderer-provided session object.
3. **Data migration.** Migrate legacy accounts and ownership metadata with backups, a staged rollout, and a tested rollback path. Treat existing password/session material as potentially exposed if it was ever stored or distributed in an untrusted client.
4. **Rules redesign.** Default-deny reads and writes. Enforce `auth != null`, `auth.uid` ownership, group membership, message sender ownership, schema/type/size validation, and server-controlled role fields. Avoid rules that trust a client-supplied `sender`, `owner`, `role`, or nickname.
5. **Emulator tests.** Add Firebase Rules Unit Tests for anonymous access, cross-account reads/writes, non-member group access, message spoofing, deletes, oversized payloads, and authorized user flows.
6. **Staged rollout.** Test new rules against migrated clients in a non-production Firebase project before production deployment. Keep a documented rollback plan.
7. **Abuse controls.** Add server-side rate limits/quotas and payload limits. Database rules are authorization controls, not a complete DDoS mitigation system.

## OTA note

The HTML client includes OTA release diagnostics and a client-side signature comparison. A check performed entirely in renderer code cannot by itself authorize a publisher or protect a signing secret. OTA publishing should be restricted to a trusted release pipeline; artifacts should be signed with a private key kept outside the repository and verified by a public key embedded in the client. Never execute arbitrary JavaScript fetched from a database as an update.

## Static guard

Run:

```bash
node scripts/audit-firebase-rules.js
```

The guard fails when it finds public `.read` grants or write grants without an `auth.uid` check. It is intentionally expected to report findings against the current legacy rules. Passing this static check is not proof of correct authorization; Firebase Emulator tests remain mandatory.

## Verified / not verified

**Verified in repository:** contents of `database.rules.json`, the README's migration warning, the existence of WebRTC peer-connection and signaling code, and the current source revision noted above.

**Not verified:** deployed Firebase rules (they may differ from this file), actual account data exposure, Netlify-to-GitHub linkage, production OTA contents, runtime WebRTC call quality, or DDoS resilience. These require access to the relevant dashboards and controlled tests.
