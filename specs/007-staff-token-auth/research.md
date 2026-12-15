# Research: M7 Split Frontend Auth

Phase 0 decisions. Each entry states the decision, why it wins here, and what was rejected.
Claims about installed behaviour were checked against the installed packages and the current
repository.

## R1. Access tokens are signed by Django; refresh tokens are opaque and hashed

**Decision**: the access token is a compact signed string produced by
`django.core.signing.dumps` with a dedicated salt. Its payload holds the user id and the
user's `token_version`, and `loads(max_age=...)` enforces the 15 minute lifetime. The refresh
token is `secrets.token_urlsafe(32)` and only its SHA-256 hex digest is stored.

**Rationale**: Django's signer is already available, gives tamper detection and a timestamped
maximum age, and needs no new dependency. The raw refresh token is never stored, so a read of
the token collections cannot mint a session. The access token carries only a user reference
and a version; role, store assignments, and active state are read from the current user on
every request, so changes apply on the next request.

**Alternatives considered**: JWT through PyJWT (new dependency and key configuration for no
needed claim richness); opaque access tokens stored in Mongo (an extra collection, a write on
every issuance, and cleanup, while the user read already happens); keeping Django sessions
(contradicts decision 41 and FR-006).

## R2. One family document per credential event and one document per refresh token

**Decision**: `TokenFamily` stores the user, creation time, fixed 30 day `expires_at`, and
revocation timestamp. `RefreshToken` stores the hashed token, its family, creation time, and
`spent_at`. A new credential event (sign in or self-service password change) creates a new
family; every renewal creates a new refresh token in the same family and marks the old one
spent.

**Rationale**: the family owns the absolute deadline and revocation, so revoking a family is
one document update and every descendant token fails. Separate token records give a unique
index lookup on `token_hash` and avoid rewriting a growing embedded array on every 15 minute
renewal. This matches the fixed-window rotation model used by Cognito and the reuse detection
required by RFC 9700.

**Alternatives considered**: one family document with an array of token hashes (unbounded
document growth and a larger update per refresh); a single refresh token field overwritten on
rotation (cannot recognize a spent token and therefore cannot detect reuse); JWT refresh
tokens with no server record (cannot revoke on logout or password change).

## R3. Rotation and reuse revocation use one transaction and one targeted update

**Decision**: `identity.services.renew_token_pair` runs inside
`django_mongodb_backend.transaction.atomic`, wrapped by `core.transactions.retry_on_conflict`.
It loads the token by hash, checks the family deadline and revocation and the user's active
state, then marks the token spent with a filter that requires `spent_at` to be null. A zero
update count means the token was already spent: the service revokes the family and refuses the
request. A successful update creates the replacement token in the same family. The response
pair is issued only inside that success path.

**Rationale**: `select_for_update()` is a documented no-op on this backend. The conditional
update is the guard: two simultaneous renewals cannot both spend the same token. The losing
transaction retries, sees the spent token, revokes the family, and the winner's new token is
also refused on its next use, which is exactly the clarified Q2 answer. `retry_on_conflict`
already exists in `core/transactions.py` and wraps the same kind of conflict in inventory and
account writes.

**Alternatives considered**: read-then-save in Python (two renewals can both succeed under
snapshot isolation); a database lock (unsupported no-op); a grace window (rejected in clarify
Q2; the frontend will coordinate one refresh across tabs).

## R4. Access validation loads the user and checks a credential version

**Decision**: the DRF bearer authenticator parses the `Authorization: Bearer <token>` header
and delegates to `identity.services.account_for_access_token`, which verifies the signature and
15 minute age through Django signing, loads the user by id, and refuses the request when the
user is missing, inactive, or has a different `token_version` from the token payload. Role, store assignments, and other fields are always the live user's
values. Sign out revokes the refresh family only; an already issued access token remains valid
until its short lifetime ends, as decision 41 says. Password change and deactivation bump
`token_version` and revoke every family.

**Rationale**: this satisfies FR-007, FR-007A, and FR-010 to FR-015 without a server side
access token collection. The stored version is one integer field and closes the one case the
short lifetime alone cannot: a password change must cut off other devices immediately. Signing
out is intended to end renewal, not to recall a token the server does not store.

**Alternatives considered**: storing every access token so logout can delete it (extra
collection and cleanup for a 15 minute window); checking only expiry (password change would
leave old access tokens usable for up to 15 minutes, contrary to FR-007A); encoding role and
stores in the token (stale permissions until expiry, contrary to FR-007).

## R5. Auth routes keep their paths and add one refresh route

**Decision**: the existing routes stay at `/api/auth/login/`, `/api/auth/logout/`, and
`/api/auth/me/`. Add `POST /api/auth/refresh/`. Login returns the existing profile fields plus
`access_token`, `refresh_token`, `token_type`, and `expires_in`, and no longer calls
`django.contrib.auth.login`. Refresh takes `refresh_token` and returns the same four token
fields. Logout takes `refresh_token`, is `AllowAny` with no authentication classes, revokes
that token's family when found, and answers 204 even for an unknown or already revoked token.
A self-service password change through `PATCH /api/auth/me/` returns the profile plus a fresh
token pair; a password change that targets another account returns no tokens for that account.

**Rationale**: existing clients and tests already use the three paths, and keeping them avoids
a migration for the admin session path. Login cannot create a session cookie because FR-006
says the JSON API does not accept session cookies. Logout must work after the access token has
expired, so its only credential is the refresh token. The 204 on an unknown token is
idempotent and avoids revealing whether the token existed. Self-service pair return is FR-007B.

**Alternatives considered**: a new `/token/` path (needless path migration); requiring a valid
access token for logout (breaks logout after access expiry); returning tokens from every
account edit (leaks a session to the actor for another target).

## R6. Password changes run through identity services in one transaction

**Decision**: both `identity.views.MeView` and the account update path call identity service
functions that save the serializer and, when a password field was supplied, run the password
side effects in the same transaction: increment `User.token_version`, revoke every
`TokenFamily` for that user, and, when the actor is the target, create a fresh family and
return its token pair. Admin changes to another account do not create a pair. Deactivation
likewise bumps the version and revokes families.

**Rationale**: the version, revocation, and password write must agree; a failure halfway
cannot leave a changed password with live tokens. Keeping the side effects in the owning
context avoids duplicating them in two views and keeps the domain boundary intact.
Deactivation revocation is the same security event: the account is no longer usable and old
tokens should not revive if it is reactivated (FR-007A).

**Alternatives considered**: handling revocation in each view (duplicate logic and easy
omissions); overriding `User.save` (would also fire on unrelated saves and make bulk updates
silent); bumping only on logout (does not satisfy the password change decision).

## R7. Per-IP throttling uses DRF rate classes and settings-backed rates

**Decision**: add `identity/throttles.py` with two small `SimpleRateThrottle` subclasses,
one for login and one for renewal. Their rate strings come from
`AUTH_LOGIN_THROTTLE_RATE` (default `10/min`) and `AUTH_REFRESH_THROTTLE_RATE` (default
`30/min`) in `core/settings.py`, read from the environment with `django-environ`. The client
key is DRF's `get_ident`, which uses `REMOTE_ADDR`. Login and refresh views set their own
throttle classes; over-limit requests receive DRF's 429 response before any credential check.
Tests clear the cache and use `override_settings` to lower the limits.

**Rationale**: DRF already ships throttling and the project already runs Django's cache. No
new dependency or service is needed. Reading the rate from settings on each throttle instance
means a deployment changes a limit by environment without a code change. The default cache is
per-process memory, which is enough for this single-process demo deployment; a multi-worker
deployment would need a shared cache, recorded here as a known limitation rather than hidden.

**Alternatives considered**: adding Redis or another cache service (new dependency and
install approval for a small deployment); no throttle (rejected in clarify Q3); hand-written
counters in Mongo (unnecessary writes and a second expiry mechanism).

## R8. CORS uses django-cors-headers with exact-origin matching

**Decision**: set `CORS_ALLOWED_ORIGINS` from `env.list("CORS_ALLOWED_ORIGINS", default=[])`,
set `CORS_ALLOW_ALL_ORIGINS = False` in every environment including debug, and set
`CORS_ALLOW_CREDENTIALS = False`. Filter configured entries so only exact
`scheme://host[:port]` values survive; any entry with a path, trailing slash, query, or
fragment is ignored. Replace the middleware class with a small subclass in `core/cors.py`
that matches the full `Origin` header string against the validated list instead of relying on
the package's scheme and netloc comparison. Keep `Authorization` and the `Content-Type` header in the
allowed request headers and allow the methods the API uses.

**Rationale**: the package is already installed and in `MIDDLEWARE`. Its own system checks
report an error for configured origins with a path, but its `_url_in_whitelist` compares only
scheme and netloc, which would accept a request origin with a trailing slash or path. FR-023
needs exact scheme, host, and port, so the subclass is the smallest way to guarantee it.
Credentials stay off because tokens travel in the `Authorization` header, not cookies. Listed
origins still face normal token authentication.

**Alternatives considered**: keeping `CORS_ALLOW_ALL_ORIGINS = DEBUG` (a wildcard in debug,
contrary to FR-017); a custom regex list (easier to mis-anchor and harder to read); writing a
CORS middleware from scratch (re-implements preflight and header rules the package already
supplies).

## R9. Session authentication leaves the JSON API; admin keeps it

**Decision**: set `DEFAULT_AUTHENTICATION_CLASSES` to the bearer authenticator only. Remove
the old `core.authentication.SessionAuthentication` class usage. Django admin continues to use
Django's session middleware and `ModelBackend`, which are separate from DRF authentication.
`tests/conftest.py` `as_user` issues a token pair directly through identity services and sets
the `Authorization` header on the client, replacing `force_login`. `tests/test_auth.py` is
updated for the new login body and logout contract.

**Rationale**: FR-006 says the JSON API must not accept session cookies, and decision 41 keeps
Django session auth for admin. Most existing tests only need an authenticated client, so the
fixture change keeps their assertions meaningful under bearer auth. Public shop views already
set `authentication_classes = []`, so they remain anonymous.

**Alternatives considered**: supporting both session and bearer on the API (leaves the
cookie/CSRF path active contrary to FR-006); turning off Django sessions globally (breaks
admin); creating a separate test token header without updating the fixture (duplicates work
across many test files).

## R10. Token lifetimes are deployment settings with the clarified defaults

**Decision**: add `TOKEN_ACCESS_LIFETIME_SECONDS` (default `900`, 15 minutes) and
`TOKEN_REFRESH_LIFETIME_SECONDS` (default `2592000`, 30 days) to `core/settings.py`, read from
the environment. The family stores the absolute expiry when its credential event creates it
(sign in or self-service password change); rotation copies the same family deadline into the
replacement and never extends it. There is no idle lifetime. Tests age an access token by monkeypatching
`django.core.signing.time.time`, with no production time seam, and test refresh expiry by
directly creating a family or token record at its deadline, without sleeping.

**Rationale**: the clarified Q4 answer fixes these defaults and requires them to remain
configurable. A single expiry timestamp on the family makes the absolute rule exact and easy
to assert, and keeps the extra state that an idle clock would require out of this slice.

**Alternatives considered**: hard-coded lifetimes (no deployment tuning); idle plus maximum
lifetimes (clarified Q4 chose the single absolute rule); a per-token expiry that could drift
from the family deadline (two sources of truth).

## R11. Expired families are cleaned up lazily, not by a background job

**Decision**: when a credential event issues a new family (sign in or self-service password
change), before creating it, delete that user's families whose `expires_at` is in the past;
the foreign key cascade removes their refresh tokens. No scheduled job or TTL index is added in this slice. Revoked families remain until
their expiry and are removed by the same lazy cleanup.

**Rationale**: the demo has a small staff set, and every active user creates a fresh family on
the auth routes, so per-user token storage stays bounded without a new process or migration
feature. This is a recorded limitation for dormant accounts, not a hidden cleanup claim.

**Alternatives considered**: a cron or management command (new operational surface outside
this slice); TTL index through raw Mongo migration (more backend-specific than the feature
needs); unbounded retention (unnecessary collection growth for a monthly signing cadence).
