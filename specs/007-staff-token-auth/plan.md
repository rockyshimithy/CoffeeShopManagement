# Implementation Plan: M7 Split Frontend Auth: Bearer Tokens and CORS

**Feature directory**: `007-staff-token-auth` (feature directory convention, not the git branch) | **Builder model**: `deepseek-v4.1-flash` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/007-staff-token-auth/spec.md`

**Note**: `setup-plan.sh` copied the plan template into this file on 2026-12-15 and reported
`BRANCH` as `007-staff-token-auth`. `.specify/extensions.yml` does not exist, so no hooks run
before or after this phase.

## Summary

This is the backend auth slice of the management frontend milestone. It adds bearer
authentication to the JSON API, rotating refresh tokens with reuse detection, sign out and
password change revocation, per-client-IP throttling on sign in and renewal, and an explicit
CORS origin allowlist.

The access token is signed with Django's built-in signer and carries the user id and a
credential version. The refresh token is opaque, random, and stored only as a SHA-256 hash in
two identity collections: one `TokenFamily` per credential event (sign in or self-service password change) with a fixed 30 day deadline, and one
`RefreshToken` per rotation with a spent timestamp. Rotation and reuse revocation run in one
Mongo transaction through `core.transactions.retry_on_conflict`. A password change or
deactivation bumps `User.token_version` and revokes every family in the same transaction, so old
access tokens and old refresh tokens both stop immediately and stay dead after a reactivation.
Sign in returns a fresh pair, renewal returns a fresh pair, and a self-service password change
returns a fresh pair for that caller.

The JSON API authenticates only with bearer tokens after this change. Django admin keeps its
session sign in, and the public shop endpoints stay anonymous. No new runtime dependency is
added. `django-cors-headers` and DRF throttling already exist in the environment.

The technical decisions are numbered R1 to R11 in [research.md](./research.md).

**Terminology**: the spec words are "sign in", "sign out", and "renewal". Plan prose also uses
"login", "logout", and "refresh" when naming routes and test areas. Class, setting, route, and
field identifiers keep their code spelling, including `LoginView`, `LogoutView`,
`AUTH_LOGIN_THROTTLE_RATE`, `/api/auth/login/`, `/api/auth/refresh/`, and `refresh_token`.

## Technical Context

**Language/Version**: Python 3.12 or newer

**Primary Dependencies**: unchanged. Django 6.1.3, django-mongodb-backend 6.1.0,
djangorestframework 3.18.x, django-cors-headers 4.9.x, django-environ 0.14.x. Django's own
`signing`, `secrets`, and `hashlib` cover token signing, generation, and hashing, so no JWT or
crypto dependency is requested.

**Storage**: MongoDB 8.0 on the existing single node replica set. Two new collections,
`identity_tokenfamily` and `identity_refreshtoken`, plus one migration adding
`identity_user.token_version`.

**Testing**: pytest with pytest-django against the Compose MongoDB. `tests/conftest.py`
`as_user` changes from session login to issuing a bearer token. `tests/test_auth.py` is
updated, and new tests cover token lifecycle, the concurrent refresh race, password change,
throttling, CORS, and admin session refusal. The existing test suite must pass under the new
fixture.

**Target Platform**: Linux containers through Docker Compose, development on Ubuntu 24.04, CI
on GitHub Actions.

**Project Type**: JSON web service with Django admin and server rendered public shop pages.

**Performance Goals**: design intent only; the suite asserts no numeric target here. One user
read per authenticated request, one indexed token lookup and one small transaction per renewal,
and throttling through Django's cache that never reaches Mongo. SC-001 is a user outcome
observed by hand in T023, not a buildable task assertion.

**Constraints**: `prefetch_related()` is unsupported and no endpoint here lists related rows.
`select_for_update()` is a no-op, so rotation relies on a targeted update inside an atomic block
and `retry_on_conflict`. Tokens never appear in URLs, logs, or error bodies. The JSON API must
not accept session cookies; Django admin must keep them. CORS must never be a wildcard and must
never allow credentials. Default cache for throttling is Django's per-process memory cache,
which fits one service process and is recorded as a limitation in R7.

**Scale/Scope**: a small staff user set, one JSON API service, three auth routes plus existing
profile and account routes, one migration, two new collections of token state, and no new
delivery mechanism.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status | Evidence |
|---|---|---|
| Modular monolith, module under `src/apps/` | PASS | Token models, token services, throttles, and auth views stay in `src/apps/identity`. `core/authentication.py` is a DRF transport adapter that calls `identity.services`, not a second domain. |
| Domain boundary rule | PASS | No other context imports identity models. `core` calls the public `identity.services` function to resolve an access token. Existing contexts keep using the request user the DRF authenticator sets. |
| Ponytail, no unneeded patterns | PASS | No new dependency, no JWT library, no Redis, no repository or event layer. DRF throttling and `django-cors-headers` are already installed. The exact-origin middleware is a small subclass needed by FR-023. |
| Strict SDD | PASS | Spec 007 is clarified with four recorded answers. Plan, tasks, analyze, implement, and converge follow in order. |
| Code quality, type hints, tests | PASS | Ruff and pytest already run in CI. Every new or changed code file declares basic type hints (Principle 4), and T021 checks every one of them because Ruff does not enforce this; unit and integration tests cover the behavior, including the concurrent refresh race. |
| I1 store scoped access | PASS | Authentication still resolves the current database user every request. The existing `scope_stores` and permission helpers are untouched and now run under bearer auth. |
| I2 pool isolation | PASS | No stock code is changed. Inventory routes simply authenticate with bearer tokens. |
| I3 one product identity | PASS | No product or order code is changed. |
| I4 stock is never read then saved | PASS | No stock write path is changed. |
| Data layer, engine version match | PASS | No dependency change. New models use `ObjectIdAutoField` and one identity migration. |
| Data layer, ObjectId handling | PASS | User and family references use ObjectId fields and existing lookup helpers. |
| Data layer, query rules | PASS | Token lookup uses the unique `token_hash` index. No new list endpoint exists. Expired family cleanup is a bounded per-user delete on token pair issuance (sign in or self-service password change). |
| Scheduled endpoint is cached | N/A | The schedule cache is unchanged. |
| Complexity justification | PASS | The two token collections and the exact-origin CORS subclass are justified in Complexity Tracking and `research.md`. |

**Post-design re-check**: PASS. The plan keeps all token writes in `identity`, leaves Django
admin and the anonymous shop untouched, uses one transaction for rotation and one for password
change, and adds no new dependency.

## Complexity Tracking

| Decision | Why it is not simpler |
|---|---|
| Two token collections, `TokenFamily` and `RefreshToken` | One collection per family with a token array grows on every 15 minute renewal and turns reuse detection into rewriting a growing array. Separate token records keep a unique hash lookup and a small single-document update, and the family document owns the fixed 30 day deadline and revocation. |
| Exact origin CORS middleware subclass | `django-cors-headers` compares scheme and netloc only when matching a request origin, so a configured or sent value with a trailing slash or path can still match. FR-023 requires exact scheme, host, and port. A small subclass comparing the full origin string is simpler than replacing the package. |
| `User.token_version` field | Password change and deactivation must invalidate access tokens on the next request while access tokens remain stateless. Checking the current user already happens on every request, so one integer version on the user is the smallest state that makes old access tokens fail immediately. |

## Project Structure

### Documentation (this feature)

```text
specs/007-staff-token-auth/
├── spec.md              # Feature specification, clarified 2026-12-15
├── plan.md              # This file
├── research.md          # Phase 0 decisions, R1 to R11
├── data-model.md        # Phase 1 collections, fields, indexes, state
├── quickstart.md        # Phase 1 end to end validation guide
├── contracts/
│   └── api.md           # Phase 1 HTTP contract for auth and CORS
├── checklists/
│   └── requirements.md  # Spec quality checklist, all items pass
└── tasks.md             # Phase 2 output, created by /speckit.tasks
```

### Source Code (repository root)

```text
src/apps/identity/
├── models.py            # CHANGED: User.token_version, TokenFamily, RefreshToken
├── migrations/
│   └── 0004_tokens_and_token_version.py  # NEW
├── services.py          # CHANGED: issue, rotate, revoke_token_family, password change, token lookup
├── serializers.py       # CHANGED: refresh and logout input, password response support
├── views.py             # CHANGED: token responses, refresh route, logout, password change
├── urls.py              # CHANGED: add auth/refresh/
└── throttles.py         # NEW: login and renewal rate classes

src/core/
├── authentication.py    # CHANGED: BearerAuthentication, 401 challenge
├── cors.py              # NEW: ExactOriginCorsMiddleware subclass
└── settings.py          # CHANGED: bearer default, token lifetimes, throttle rates,
                         #   explicit CORS allowlist, exact CORS middleware

tests/
├── conftest.py          # CHANGED: as_user issues a bearer token
├── test_auth.py         # CHANGED: login, bearer, logout, password change, admin session
├── test_token_lifecycle.py  # NEW: rotation, reuse, expiry, race, deactivation
├── test_auth_throttle.py    # NEW: per-IP limits and configurable rates
└── test_auth_cors.py        # NEW: allowed and unlisted origins, preflight, credentials
```

No changes are planned for `apps/shop`, `apps/workforce`, `apps/stores`, `apps/catalog`,
`apps/inventory`, or `apps/commerce` source code. Their existing tests exercise bearer auth
through the updated `as_user` fixture.

User Story 5's T019 verification surface is existing repository code that this feature does not
change: the route mounts in `src/core/urls.py`, the public shop routes in
`src/apps/shop/public_urls.py`, the shop views in `src/apps/shop/api.py`, and the
`make_shop_product` and `make_online_stock` fixtures in `tests/conftest.py`.

## Traceability

| Requirement | Home |
|---|---|
| FR-001, FR-002, FR-003 | `identity/views.py` `LoginView`, `identity/serializers.py`, `identity/services.py` |
| FR-004, FR-005, FR-006 | `core/authentication.py`, `core/settings.py`, `identity/services.py` |
| FR-009 | `identity/views.py`, `identity/serializers.py`, `identity/services.py`, `core/authentication.py`, `core/settings.py`, `tests/conftest.py`, `tests/test_auth.py`, `tests/test_token_lifecycle.py` |
| FR-007, FR-007A, FR-007B, FR-008 | `identity/services.py`, `identity/models.py`, `identity/views.py` |
| FR-010 to FR-016 | `identity/services.py`, `identity/models.py`, `identity/views.py`, `core/settings.py` |
| FR-017 to FR-023 | `core/settings.py`, `core/cors.py`, `identity/views.py` |
| FR-024 | `core/settings.py`, `tests/test_auth.py` |
| FR-025 | `apps/shop/api.py` unchanged, `tests/test_auth.py` |
| FR-026, FR-027 | `identity/throttles.py`, `identity/views.py`, `core/settings.py`, `tests/test_auth_throttle.py` |
