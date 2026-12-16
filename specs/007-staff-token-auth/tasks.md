# Tasks: M7 Split Frontend Auth: Bearer Tokens and CORS

**Input**: Design documents from `/specs/007-staff-token-auth/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api.md`, `quickstart.md`

**Tests**: Included. The constitution requires tests, the plan names the test files, and
`SC-002` to `SC-008` are criteria only a suite can prove. `SC-001` is a user outcome observed
by hand in T023.

**Organization**: Tasks are grouped by user story so each story has its own phase and
independent test criteria. The P1 story is the MVP. Later stories build on its token tables and
settings but keep their own endpoints and test cases.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with other tasks in the same phase (different files, no
  dependency on an incomplete task)
- **[Story]**: Which user story this task serves (`US1` to `US5`). Cross-cutting phases
  (Setup, Foundational, Polish) omit `[Story]`, so tasks in Phase 1, Phase 2, and Phase 8
  carry `[ID]` and optional `[P]` only
- Every task names the exact files it touches

**Terminology**: task prose uses the spec words "sign in", "sign out", and "renewal".
Class, setting, route, and field identifiers keep their code spelling, including `LoginView`,
`LogoutView`, `AUTH_LOGIN_THROTTLE_RATE`, `/api/auth/login/`, `/api/auth/refresh/`, and
`refresh_token`.

## Path Conventions

Single project at the repository root. Context code lives under `src/apps/<context>/`, shared
code under `src/core/`, and tests under `tests/`. Django commands run as
`uv run python src/manage.py ...`; tests run as `uv run pytest`.

---

## Phase 1: Setup

**Purpose**: Confirm the existing suite and tooling are green before touching auth.

- [X] T001 Confirm the baseline from the repository root: run `git branch --show-current`, `docker compose ps mongo` (expected healthy), `uv run pytest` (record the passing test count), `uv run ruff check .`, and `uv run ruff format --check .`. Record the branch, test count, and lint result in `specs/007-staff-token-auth/tasks.md` so a later regression is visible. Do not proceed while the baseline is red.
  - Recorded 2026-12-15: branch `feature/007-staff-token-auth`, mongo healthy, `387 passed in 365.60s`, `ruff check .` clean (`All checks passed!`), `ruff format --check .` clean (`130 files already formatted`).

**Checkpoint**: the existing suite is recorded and green.

---

## Phase 2: Foundational (blocking prerequisites for all stories)

**Purpose**: the token collections, their migration, the lifetime constants, the throttle rate
constants, and the throttle classes. No story can run before these exist.

- [X] T002 [P] Update `src/apps/identity/models.py`: add `token_version = models.PositiveIntegerField(default=0)` to `User`; add `TokenFamily` with `user` foreign key to `User` (`on_delete=models.CASCADE`, `related_name="token_families"`), `created_at` (`auto_now_add=True`), `expires_at`, and `revoked_at` (`null=True, blank=True`), with a foreign key index on `user` and an index on `expires_at`; add `RefreshToken` with `family` foreign key to `TokenFamily` (`on_delete=models.CASCADE`, `related_name="refresh_tokens"`), `token_hash` (`max_length=64`, `unique=True`), `created_at` (`auto_now_add=True`), `spent_at` (`null=True, blank=True`), and `expires_at`, with an index on `expires_at`. Run `uv run python src/manage.py makemigrations identity --name tokens_and_token_version` to create `src/apps/identity/migrations/0004_tokens_and_token_version.py`. The exact field names and constraints are in `specs/007-staff-token-auth/data-model.md`.
- [X] T003 [P] Update `src/core/settings.py`: add `TOKEN_ACCESS_LIFETIME_SECONDS = env.int("TOKEN_ACCESS_LIFETIME_SECONDS", default=900)`, `TOKEN_REFRESH_LIFETIME_SECONDS = env.int("TOKEN_REFRESH_LIFETIME_SECONDS", default=2592000)`, `AUTH_LOGIN_THROTTLE_RATE = env("AUTH_LOGIN_THROTTLE_RATE", default="10/min")`, and `AUTH_REFRESH_THROTTLE_RATE = env("AUTH_REFRESH_THROTTLE_RATE", default="30/min")`. Lifetimes and rates must be deployment configurable without a code change (FR-010, FR-013, FR-026, FR-027).
- [X] T004 Create `src/apps/identity/throttles.py` with two `SimpleRateThrottle` subclasses, `AuthLoginThrottle` and `AuthRefreshThrottle`, keyed by DRF `get_ident` per client IP. Each class keeps a distinct scope (`"auth_login"` and `"auth_refresh"`, so cache keys do not collide) and overrides `get_rate(self)` to return `settings.AUTH_LOGIN_THROTTLE_RATE` or `settings.AUTH_REFRESH_THROTTLE_RATE` directly. Do not rely on DRF's default `get_rate()`, which reads `REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"][scope]` and raises `ImproperlyConfigured` when the scope is absent; do not add `DEFAULT_THROTTLE_RATES` entries. Reading the setting in `get_rate()` per instance lets `override_settings` in T006 and T012 change the cutoff. This task depends on T003.

**Checkpoint**: the token schema, migration, lifetime settings, and throttle classes exist. No route is changed yet.

---

## Phase 3: User Story 1 - A staff member signs in and calls the API with an access token (Priority: P1) MVP

**Goal**: sign in returns a profile plus tokens without a Django session, bearer auth protects every JSON route, password changes cut off old credentials and keep the caller signed in, and sign-in attempts are throttled.

**Independent Test**: Sign in as a manager of one store, read `/api/auth/me/` with the returned access token, and confirm the profile and store-scoped data come back. Repeat with no token, a malformed token, an expired token, and a deactivated account and confirm 401. Change the password through `/api/auth/me/`, confirm a fresh pair is returned, and confirm the old access token and old refresh token both fail.

### Tests for User Story 1

- [X] T005 [P] [US1] Update `tests/conftest.py` so the `as_user` fixture issues a bearer token for the user through the new identity service instead of calling `force_login`, and rewrite `tests/test_auth.py` for the bearer contract. Cover: sign in returns profile fields plus `access_token`, `refresh_token`, `token_type`, and `expires_in`; no `sessionid` cookie is set; wrong password and unknown email answer identically; deactivated accounts cannot sign in; missing fields answer 400; `/api/auth/me/` answers 401 with no, malformed, expired, or invalid token; a deactivated account is refused on the next request; a role or store change applies on the next request; profile read and update fields still work; self-service password change through `/api/auth/me/` returns a fresh pair, cuts off the old access token on its next request, and revokes old refresh families, and the new password-change family has a fresh `expires_at` equal to `now + settings.TOKEN_REFRESH_LIFETIME_SECONDS` (a new 30 day window, later than the old family deadline), with a renewal inside that window still expiring at the same new deadline; an admin password change of another account returns no tokens for that target and cuts off the target. Expired access tokens are produced in tests by monkeypatching `django.core.signing.time.time`, so no production time seam is added. Assert that no issued or refused response carries a token in a URL, query string, error body, or captured server log (FR-007A, FR-009), and that reactivating a deactivated account does not restore its old access or refresh tokens. In `tests/conftest.py` add a session-scoped custom `logging.Handler` (not `caplog`, which is function-scoped in pytest and cannot be requested by a session-scoped fixture) attached to the root logger for the whole session: the handler keeps a registry of issued and presented token strings recorded by the test token helpers, checks every log record's formatted message for any registered token, and fails the suite at teardown if any match was recorded (SC-006). Tests must fail before implementation.
- [X] T006 [P] [US1] Create `tests/test_auth_throttle.py` with the sign-in throttling cases: exceeding the configured sign-in limit answers 429 with no token or account data, a second client IP is not affected, and changing `AUTH_LOGIN_THROTTLE_RATE` through `override_settings` changes the cutoff. Clear the Django cache in the test setup so counters do not leak between tests. Tests must fail before implementation.

### Implementation for User Story 1

- [X] T007 [US1] Add the token primitives to `src/apps/identity/services.py`: a SHA-256 hex hash helper, a random refresh token generator, signed access token encode and decode using Django signing with a dedicated salt and `max_age=settings.TOKEN_ACCESS_LIFETIME_SECONDS`, `issue_token_pair(user)` returning the token pair and `expires_in` with a fixed family `expires_at` of `now + settings.TOKEN_REFRESH_LIFETIME_SECONDS`, `account_for_access_token(raw_token)` verifying signature and age and checking the live user's active state and `token_version`, and `revoke_all_token_families(user_id)`. `issue_token_pair` lazily deletes the user's expired families before creating the new family (R1, R2, R4, R10, R11). The live `User` returned by `account_for_access_token` supplies role and `store_ids` to the existing permission helpers. Every new public function declares basic type hints (Constitution Principle 4).
- [X] T008 [P] [US1] Replace the old session class in `src/core/authentication.py` with `BearerAuthentication` using DRF `BaseAuthentication`: parse `Authorization: Bearer <token>`, return `None` when no bearer header is present, call `identity.services.account_for_access_token`, return `(user, token)` on success, raise `AuthenticationFailed` for invalid or expired tokens, and return `"Bearer"` from `authenticate_header`. Update `src/core/settings.py` so `REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"]` contains only this bearer authenticator. This task depends on T007.
- [X] T009 [P] [US1] Update `LoginView` in `src/apps/identity/views.py`: keep `AllowAny` and empty authentication classes, remove the `django.contrib.auth.login` call so no session cookie or session row is created, call `identity.services.issue_token_pair`, and return the existing profile fields plus `access_token`, `refresh_token`, `token_type`, and `expires_in`. Attach `AuthLoginThrottle` to the view. This task depends on T007 and T004.
- [X] T010 [P] [US1] Add password-change side effects in `src/apps/identity/services.py`: when a profile or account update supplies a password, save inside the same atomic block, increment `User.token_version`, and revoke every `TokenFamily` for the account. Add a profile update service used by `/api/auth/me/` that returns a fresh token pair when the password changed. In `update_account`, keep the existing admin guard transaction and permission rules, apply the same version bump and family revocation for a password change, and return no pair for a target account different from the actor. When an account update sets `is_active` to `False`, bump `token_version` and revoke every `TokenFamily` for that account in the same atomic block (FR-007A). This task depends on T007.
- [X] T011 [US1] Update `src/apps/identity/views.py` and `src/apps/identity/serializers.py`: route `MeView` updates through the profile service so a successful password change answers the updated profile plus `access_token`, `refresh_token`, `token_type`, and `expires_in`; in `AccountDetailView.patch`, add the same token fields when the actor changes its own password and add none when an admin or manager targets another account. A profile read without a password change keeps the existing profile shape, and a weak password still answers 400 with no changes. This task depends on T009 and T010.

**Checkpoint**: a staff member can sign in, use the bearer token on every staff endpoint, change their own password without being signed out, and is throttled when guessing credentials.

---

## Phase 4: User Story 2 - A signed-in person renews without signing in again (Priority: P2)

**Goal**: renewal rotates a single-use token, reuse revokes the whole family, the 30-day absolute deadline is enforced at or after the boundary, and renewal is throttled.

**Independent Test**: Sign in, renew once, confirm a new pair and that the old refresh token is refused. Present the newest token and confirm it is refused because the family was revoked. Create an expired family and confirm renewal is refused. Race two renewals with a `Barrier` and confirm the family is revoked with no usable pair.

### Tests for User Story 2

- [X] T012 [US2] Create `tests/test_token_lifecycle.py` and append the renewal throttle cases to `tests/test_auth_throttle.py`. Cover: a valid refresh returns a new access token and a new refresh token and spends the old token; reusing a spent token answers generic 401 and revokes the family so the newest token also fails; a token at or after its configured absolute deadline is refused; rotation does not extend the family deadline; a missing field is 400; unknown, spent, revoked, expired, and deactivated-account tokens all answer the same generic 401 body; two simultaneous renewals released by `threading.Barrier` with `pytest.mark.django_db(transaction=True)` result in a revoked family and no usable pair; a throttled renewal answers 429 with no token; changing `AUTH_REFRESH_THROTTLE_RATE` through `override_settings` changes the renewal cutoff; and a second client IP is unaffected while the first client IP is throttled for renewal. Assert that refusal and error bodies, URLs, query strings, and captured server logs (the session leak handler from T005) never contain a presented or issued token, and that a successful renewal body carries only the access token and refresh token pair issued by that response (FR-009). This task depends on T006. Tests must fail before implementation.

### Implementation for User Story 2

- [X] T013 [US2] Add `renew_token_pair(raw_token)` to `src/apps/identity/services.py` using `django_mongodb_backend.transaction.atomic` wrapped by `core.transactions.retry_on_conflict`. Look up the token by hash, check family revocation, family `expires_at` at or after the deadline, and active user, then update the token with a conditional `spent_at__isnull=True` write inside the transaction. A zero update count is reuse: revoke the family and refuse. A successful update creates a replacement hashed token in the same family with the same `expires_at`, issues a new access token with the current `token_version`, and returns the pair. All refusals use the same generic invalid refresh failure (R1 to R4, FR-011 to FR-016). Add basic type hints to `renew_token_pair`.
- [X] T014 [US2] Add the renewal route in `src/apps/identity/views.py`, `src/apps/identity/serializers.py`, and `src/apps/identity/urls.py`: `POST /api/auth/refresh/` with `AllowAny`, empty authentication classes, a required `refresh_token` input serializer, `AuthRefreshThrottle`, a 200 response with `access_token`, `refresh_token`, `token_type`, and `expires_in`, a 400 for a missing field, and the generic 401 body for every refresh refusal. This task depends on T013 and T004. Refusal and error bodies and server logs never echo the presented or issued tokens (FR-009).

**Checkpoint**: a signed-in person stays signed in by rotating tokens, reuse ends the family, and the absolute deadline is enforced.

---

## Phase 5: User Story 3 - A staff member signs out and the session can no longer renew (Priority: P2)

**Goal**: sign out accepts a refresh token without needing a live access token, revokes its whole family, is idempotent for unknown or already revoked tokens, and leaves other sign-ins alone.

**Independent Test**: Sign in twice to create two families. Sign out with one refresh token and confirm that family cannot renew while the second family still renews. Repeat sign out with the same token and with an unknown token and confirm both answer 204.

### Tests for User Story 3

- [X] T015 [US3] Add sign-out cases to `tests/test_auth.py`: sign out with a valid refresh token answers 204 and revokes that whole family; a newer token in the family also cannot renew; repeating sign out with the already revoked token and sending an unknown token both answer 204 without reactivating anything; a missing refresh token answers 400; a token from a different sign-in is unaffected; and an access token issued before sign out still expires on its short lifetime without being extended, with the expiry produced by monkeypatching `django.core.signing.time.time` and no production time seam. Tests must fail before implementation.

### Implementation for User Story 3

- [X] T016 [US3] Add `revoke_token_family(raw_token)` to `src/apps/identity/services.py`, rework `LogoutView` in `src/apps/identity/views.py`, and add the sign-out input serializer in `src/apps/identity/serializers.py`: `POST /api/auth/logout/` uses `AllowAny`, empty authentication classes, requires `refresh_token` (400 when missing), revokes the matching family when found, and answers 204 for a known, unknown, or already revoked token. Remove the old Django session sign-out dependency from this view. This task depends on T013 and does not require an access token, so an expired access token can still sign out (FR-015, US3).

**Checkpoint**: sign out ends renewal for that family only and never touches other sign-ins or Django admin.

---

## Phase 6: User Story 4 - Split frontends call the API from configured origins (Priority: P2)

**Goal**: the API reads one explicit origin allowlist, permits listed origins and preflight headers, never allows a wildcard or credentials, and still requires a token for protected routes.

**Independent Test**: Send preflight and real requests with a listed origin and confirm allow-origin permission includes `Authorization` and the `Content-Type` header. Repeat with an unlisted origin and confirm no allow-origin header. Confirm no response sends an allow-credentials header, and a listed origin with no token still gets 401 from a protected route.

### Tests for User Story 4

- [X] T017 [US4] Create `tests/test_auth_cors.py` covering: a listed origin receives `Access-Control-Allow-Origin` on a real request and preflight, with `Authorization` and the `Content-Type` header permitted; a preflight for `PATCH` permits `PATCH`; an unlisted origin receives no allow-origin header; no response sends `Access-Control-Allow-Credentials`; a wildcard value in `CORS_ALLOWED_ORIGINS` is ignored and no wildcard allow-origin header is sent; an empty `CORS_ALLOWED_ORIGINS=[]` configuration sends no allow-origin header for any origin; configured values with a trailing slash or path are ignored and request origins with a path do not match exact entries; a listed origin without a bearer token still gets 401 on a protected endpoint; configured origins that differ in scheme or port from the request origin are ignored and do not match; and adding a second origin through settings grants it with no code change. The full protected-route and public-shop-route sweeps live in T019. Tests must fail before implementation.

### Implementation for User Story 4

- [X] T018 [US4] Create `src/core/cors.py` with an `ExactOriginCorsMiddleware` subclass of `django-cors-headers` `CorsMiddleware` that compares the full `Origin` header string against the validated exact list rather than only scheme and netloc. Update `src/core/settings.py`: read `CORS_ALLOWED_ORIGINS` through `env.list("CORS_ALLOWED_ORIGINS", default=[])`, ignore `*` and any entry that is not an exact `scheme://host[:port]` origin, including entries whose URL split has a non-empty path, query, or fragment (including a trailing slash), set `CORS_ALLOW_ALL_ORIGINS = False` in every environment, set `CORS_ALLOW_CREDENTIALS = False`, set `CORS_ALLOW_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]`, set `CORS_ALLOW_HEADERS` to an explicit list that includes `Authorization` and `Content-Type`, and replace the middleware entry with `core.cors.ExactOriginCorsMiddleware` (FR-017 to FR-023). This task depends on T008 and T003, so the three `src/core/settings.py` edits (T003, T008, T018) stay serialized.

**Checkpoint**: split frontends on listed origins can call the API with tokens, and no wildcard or credential path exists.

---

## Phase 7: User Story 5 - Django admin keeps its own session sign in (Priority: P3)

**Goal**: Django admin session sign in still works, its cookie is refused by the JSON API, and public shop routes remain anonymous.

**Independent Test**: Sign in to Django admin through its form and open a model page. Send the resulting session cookie to `/api/auth/me/` with no bearer token and confirm 401. Call `GET /api/public/products/` with no token and confirm it still answers.

### Tests and Guard for User Story 5

- [X] T019 [US5] Add the admin and public shop cases to `tests/test_auth.py`: a real `POST /admin/login/` form sign in followed by a `GET` to an admin model page still succeeds; a `sessionid` cookie alone is refused by `/api/auth/me/` and every other protected staff route in a parametrized sweep that resolves the protected routes in `src/apps/identity/urls.py` (`auth/me/`, `accounts/`, `accounts/<pk>/`, `employees/`, `employees/<pk>/`), `src/apps/stores/urls.py`, `src/apps/catalog/urls.py`, `src/apps/workforce/urls.py`, `src/apps/inventory/urls.py`, and `src/apps/commerce/urls.py` as mounted in `src/core/urls.py`, excluding the AllowAny auth routes `auth/login/`, `auth/logout/`, and `auth/refresh/`; and every public shop route in `src/apps/shop/public_urls.py` with no bearer token still answers as before: `GET /api/public/products/`, `GET /api/public/products/<id>/` and `GET /api/public/cart/?ids=<id>` (using a `make_shop_product` fixture), and `GET /api/public/stores/` answer 200, while `POST /api/public/orders/` answers 201 for a valid cart prepared with `make_shop_product` and `make_online_stock`. This story verifies the preserved boundary, so the cases are expected to pass once US1 to US4 are complete, including the `auth/refresh/` route created by T014, and must fail if session authentication returns.
- [X] T020 [US5] Add boundary tests to `tests/test_auth.py`: assert `SessionAuthentication` appears nowhere in `REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"]`, assert `django.contrib.sessions.middleware.SessionMiddleware` and `django.contrib.auth.middleware.AuthenticationMiddleware` remain in `MIDDLEWARE` so Django session sign in is untouched, and assert every public shop view in `src/apps/shop/api.py` is on `AllowAny` with empty `authentication_classes`. Do not add a second auth backend.

**Checkpoint**: admin stays on sessions, staff API stays on bearer tokens, and the public shop stays anonymous.

---

## Phase 8: Polish and cross-cutting concerns

**Purpose**: prove the whole feature, clean the code, and record observed evidence.

- [X] T021 Run `uv run ruff check .` and `uv run ruff format --check .` from the repository root and fix any lint or format problems only in `src/apps/identity/models.py`, `src/apps/identity/services.py`, `src/apps/identity/serializers.py`, `src/apps/identity/views.py`, `src/apps/identity/urls.py`, `src/apps/identity/throttles.py`, `src/apps/identity/migrations/0004_tokens_and_token_version.py`, `src/core/authentication.py`, `src/core/cors.py`, `src/core/settings.py`, `tests/conftest.py`, `tests/test_auth.py`, `tests/test_token_lifecycle.py`, `tests/test_auth_throttle.py`, and `tests/test_auth_cors.py`. Confirm every new or changed code file declares basic type hints (Principle 4), including every file listed above and every new or changed test file; Ruff does not enforce this, so check by reading each file. Record the final command result in `specs/007-staff-token-auth/tasks.md`.
  - Recorded 2026-12-15: `uv run ruff check .` printed `All checks passed!`; `uv run ruff format --check .` printed `135 files already formatted`. Read every listed file plus `tests/test_accounts.py` and `tests/test_shifts.py`; new and changed functions declare basic type hints.
- [X] T022 Run `uv run pytest` from the repository root, fix any regressions only in `tests/conftest.py`, `tests/test_auth.py`, `tests/test_token_lifecycle.py`, `tests/test_auth_throttle.py`, and `tests/test_auth_cors.py`, and record the passing test count and any exclusions in `specs/007-staff-token-auth/tasks.md`. Confirm every test in `tests/test_auth.py`, `tests/test_token_lifecycle.py`, `tests/test_auth_throttle.py`, and `tests/test_auth_cors.py` passes.
  - Recorded 2026-12-15: `uv run pytest` printed `464 passed in 424.78s (0:07:04)`, no exclusions. All four auth test files pass in that run. Also updated the two direct `force_login` call sites in `tests/test_accounts.py` and `tests/test_shifts.py` to use bearer tokens, because session cookies no longer authenticate the JSON API.
- [X] T023 Validate the end-to-end flow in `specs/007-staff-token-auth/quickstart.md` against a running `src/manage.py runserver 0.0.0.0:8000` and Docker Compose MongoDB, then record the observed sign-in, renewal reuse, sign-out, password change, CORS, and throttle results in `specs/007-staff-token-auth/tasks.md`. For password change, record that the response carries a new pair, the new access token answers 200 immediately, and the old access token and old refresh token answer 401. Record whether sign in to protected call completes under 1 minute (SC-001). If a step cannot run, record the exact reason there.
  - Recorded 2026-12-15 against a running `.venv/bin/python src/manage.py runserver ... --noreload` and the Compose MongoDB (used directly instead of `make run-dev` so each server is one stoppable process; `uv run python src/manage.py migrate` applied `identity.0004_tokens_and_token_version`): sign in returned the profile plus `token_type: Bearer`, `expires_in: 900`, and no `sessionid` cookie; `/api/auth/me/` with the token answered 200 and without it 401; renewal returned a new pair, the new access token answered 200, reusing the spent refresh token answered 401 and the newest refresh token then also answered 401; sign out answered 204 and the later renewal answered 401; the password change answer carried a new pair, the new access token answered 200 immediately, and the old access token and old refresh token both answered 401; CORS returned `Access-Control-Allow-Origin: http://localhost:5173` with `Authorization` and `content-type` allowed and no allow-credentials header, the unlisted origin got no allow-origin header, and a listed origin with no token answered 401. `make admin` reported `An active admin already exists.` because `owner@example.com` already existed with password `change-me-now`. The throttle check ran on a second server on port 8001 with `AUTH_LOGIN_THROTTLE_RATE=2/min`: the first two bad sign-ins answered 401 and the third answered 429 with no token or account data. SC-001 measured 0.532 seconds for sign in plus the protected `/api/auth/me/` call. The password change step left the dev admin password as `a-brand-new-password-456`.

**Checkpoint**: lint is clean, the full suite is green, and the quickstart results are recorded.

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: starts immediately.
- **Foundational (Phase 2)**: depends on Setup and blocks every user story.
- **User Story 1 (Phase 3)**: depends on Foundational; its token tables, services, and bearer
  authenticator are prerequisites for the later stories.
- **User Story 2 (Phase 4)**: depends on US1.
- **User Story 3 (Phase 5)**: depends on US1 and US2.
- **User Story 4 (Phase 6)**: depends on Foundational and US1. T018 edits `src/core/settings.py`
  after T003 and T008, so the three settings edits stay serialized; once US1 completes, US4 can
  run alongside US2, or alongside US3 after US2 completes.
- **User Story 5 (Phase 7)**: depends on US1, US2 (T014), and US4.
- **Polish (Phase 8)**: depends on all stories.

### Within Each User Story

- Tests are written first and must fail before implementation.
- Models and migrations before services.
- Services before endpoints and response wiring.
- A story's checkpoint is tested before moving to the next priority.

### Parallel Opportunities

- T002 (models and migration) and T003 (settings constants) touch different files and can run
  together.
- T005 (auth test updates) and T006 (sign-in throttle tests) touch different files and can run
  together after T004.
- After T007, T008 (auth adapter and settings), T009 (sign-in view), and T010 (password service)
  touch different files and can run together; T011 waits for T009 and T010.
- Test files for later stories can be written alongside each other except that T012 appends to
  `tests/test_auth_throttle.py`, which T006 creates, so T012 depends on T006. Each story's
  implementation waits for its tests and its service prerequisites.
- T021 and T022 are verification passes that may edit files under `src/` and `tests/`; run them sequentially in order after implementation, not in parallel.

---

## Parallel Example: User Story 1

```bash
# Write the two test surfaces in parallel:
Task: "Update tests/conftest.py and tests/test_auth.py with US1 cases"
Task: "Create tests/test_auth_throttle.py with sign-in throttle cases"

# After T007, split the implementation across files:
Task: "Replace SessionAuthentication in src/core/authentication.py and settings default"
Task: "Update LoginView in src/apps/identity/views.py with token response and throttle"
Task: "Add password-change side effects in src/apps/identity/services.py"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Phase 1 setup and Phase 2 foundational tasks.
2. Complete Phase 3 US1 through T011.
3. **STOP and VALIDATE**: run the US1 tests, confirm sign in, bearer access, password change
   cut-off, and sign-in throttling work independently of renewal and sign-out routes.
4. Deploy or demo the bearer-protected staff API as the first usable slice.

### Incremental Delivery

1. Setup and foundational tables and settings.
2. US1 sign in and bearer access, then test independently.
3. US2 renewal and reuse detection, then test independently.
4. US3 sign-out revocation, then test independently.
5. US4 CORS allowlist, then test independently.
6. US5 admin session and public shop boundary checks.
7. Polish: lint, full suite, quickstart evidence.

### Parallel Team Strategy

With multiple developers, complete setup and foundational together. US1 is the shared base.
After US1, one developer can take US2 while another takes US4. After US2 completes, one
developer can take US3 while another continues US4. Keep the files listed per task disjoint
during parallel work.

## Phase 9: Convergence

- [X] T024 CRITICAL: Remove the direct `apps.identity.models.User` import from `src/core/authentication.py` and type the authenticator result with a framework user type, keeping token resolution through `identity.services`, and add a boundary test asserting `src/core/` imports no `apps.*.models` per Constitution I (Domain Boundary Rule) (contradicts)
- [X] T025 Enforce an at-or-after access token deadline in `src/apps/identity/services.py` and add a test at exactly `settings.TOKEN_ACCESS_LIFETIME_SECONDS` in `tests/test_auth.py` per FR-010 (partial)

## Phase 10: Convergence

- [X] T026 Invalidate the access token from the winning renewal when reuse revokes the token family in `src/apps/identity/services.py`, and assert the whole winning pair is refused in `tests/test_token_lifecycle.py` per FR-014 (partial)
  - Recorded 2026-12-15: reuse revocation now increments the user's `token_version` in the same transaction as revoking the family, so the winning renewal's access token is refused on its next request. `tests/test_token_lifecycle.py` asserts both the renewed access token and refresh token are refused after reuse and after the simultaneous renewal race. `uv run pytest tests/test_token_lifecycle.py` printed `13 passed in 18.27s`; `uv run ruff check` on both changed files printed `All checks passed!`; `uv run ruff format --check` printed `2 files already formatted`.
