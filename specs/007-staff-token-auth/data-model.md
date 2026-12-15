# Data Model: M7 Split Frontend Auth

The feature adds **two collections**, `identity_tokenfamily` and `identity_refreshtoken`, and
**one field** on the existing `identity_user` collection, `token_version`. One identity
migration, `0004_tokens_and_token_version`, creates them. Access tokens are signed strings and
are never stored.

## New collection, `identity_tokenfamily`

### `TokenFamily`

| Field | Type | Note |
|---|---|---|
| `_id` | ObjectId | `ObjectIdAutoField`, as everywhere in this project |
| `user` | ObjectId foreign key to User | Indexed by Django's foreign key. Cascade deletes a user's families |
| `created_at` | datetime | Set when the family is issued at sign in or self-service password change |
| `expires_at` | datetime | Fixed absolute deadline, default 30 days after `created_at` (R10) |
| `revoked_at` | datetime, null allowed | Set once on logout, reuse, password change, or deactivation |

Indexes:

| Index | Purpose |
|---|---|
| `user` | Per-user revocation and lazy expired-family cleanup (R11) |
| `expires_at` | Optional scan for lazy cleanup and future maintenance |

### State changes

A family starts active on its credential event: a sign in or a self-service password change.
It becomes revoked when logout is presented with any token
in the family, when reuse of a spent token is detected, when the account password changes, or
when the account is deactivated. Time passing beyond `expires_at` also makes it expired even
without a `revoked_at` write. An expired or revoked family refuses all renewal and all token
issuance for its members.

## New collection, `identity_refreshtoken`

### `RefreshToken`

| Field | Type | Note |
|---|---|---|
| `_id` | ObjectId | `ObjectIdAutoField` |
| `family` | ObjectId foreign key to TokenFamily | Cascade deletes the family's tokens |
| `token_hash` | string, 64, unique | SHA-256 hex digest of the raw token, never the raw value |
| `created_at` | datetime | Set when the token is issued |
| `spent_at` | datetime, null allowed | Set once when the token is successfully redeemed for a rotation |
| `expires_at` | datetime | Copied from the family deadline, kept for inspection and cleanup queries |

Indexes:

| Index | Purpose |
|---|---|
| `token_hash`, unique | One lookup per renewal or logout by presented token |
| `family` | Cascade delete and family inspection |
| `expires_at` | Lazy cleanup support |

### State changes

A refresh token starts unspent. A successful renewal sets `spent_at` atomically and creates
one replacement token in the same family with the same `expires_at`. Presenting an unspent
token whose family is active and unexpired and whose user is active succeeds. Presenting a
spent token revokes the whole family: both the spent token and every descendant token are then
refused. Presenting any token after the family's `expires_at` is refused.

The `token_hash` field is always a 64 character lowercase SHA-256 hex string. The raw refresh
token is returned once to the client and never written to storage, logs, or another field.

## Change to `identity_user`

| Field | Type | Default | Note |
|---|---|---|---|
| `token_version` | PositiveIntegerField | `0` | Incremented on password change and deactivation. Embedded in access tokens and checked on every request |

Existing users receive the default value through the migration. No backfill is needed.

## Validation rules

| Rule | Enforced in | Result |
|---|---|---|
| Access token has a valid signature and age at most `TOKEN_ACCESS_LIFETIME_SECONDS` | `core.authentication` parses the header and delegates to `identity.services.account_for_access_token`, which verifies using Django signing | 401 unauthenticated |
| Access token user exists, is active, and has the matching `token_version` | `identity.services.account_for_access_token` | 401 unauthenticated |
| Refresh token hash matches one stored record | `identity.services.renew_token_pair` | 401 with the generic invalid refresh message |
| Family is not revoked and `expires_at` is in the future | `identity.services.renew_token_pair` | 401 with the generic invalid refresh message |
| User is active | `identity.services.renew_token_pair` | 401 with the generic invalid refresh message |
| Refresh token is unspent at the moment of the atomic update | `identity.services.renew_token_pair` | Reuse detected, family revoked, 401 |
| Refresh token belongs to exactly one family | Unique family field and model relation | Refused if malformed |
| Password change bumps `token_version` and revokes all families | `identity.services` account and profile update paths | Old access and refresh tokens refused on next use |
| Deactivation bumps `token_version` and revokes all families | `identity.services` account update path | Old access and refresh tokens refused after reactivation |
| Password change only issued by self returns a pair | `identity.services` | Pair returned; admin target change returns no pair |
| Expired families are deleted for the user on token pair issuance (sign in or self-service password change) | `identity.services.issue_token_pair` | Bounded per-user storage (R11) |

## Derived reads, not storage

- Access token validity is derived from the signature, timestamp, and the current user's
  `token_version`, active flag, role, and store assignments.
- The family deadline is derived from `expires_at`; no extension occurs on rotation.
- Token usage time is `spent_at` on the refresh record; no separate usage counter is stored.

## What is deliberately not stored

- No raw access token and no raw refresh token.
- No idle deadline field; this feature uses one absolute family deadline (clarified Q4).
- No Django session row for JSON API sign in; admin sessions continue in Django's own session
  collection, untouched by this feature.
- No permission snapshot in a token; role and stores always come from the live user.
- No token list endpoint and no audit log collection for every refresh; FR-009 only forbids
  token logging and stores no audit record here.
