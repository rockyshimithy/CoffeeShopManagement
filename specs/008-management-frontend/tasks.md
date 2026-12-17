# Tasks: M7 Management Platform Frontend

**Input**: Design documents from `/specs/008-management-frontend/`

**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/frontend.md`, `quickstart.md`

**Tests**: Included. FR-046 and SC-013 require the Playwright browser suite, and the plan names
`tests/test_management_frontend.py` for the database-free source asserts. `SC-002` to `SC-013`
are criteria only a suite can prove; `SC-001` and the manual walk live in `quickstart.md`.

**Organization**: Tasks are grouped by user story so each story has its own phase and
independent test criteria. The plan puts the deploy and security slice last as US8, after all
screens exist. US1 and US2 are the shared P1 base; later stories build their screens on the
shared modules from Phase 2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel with other [P] tasks in the same phase after that phase's tests-first task completes when that phase has one (different files)
- **[Story]**: Which user story this task serves (`US1` to `US8`). Cross-cutting phases
  (Setup, Foundational) omit `[Story]`, so tasks in Phase 1 and Phase 2 carry `[ID]` and
  optional `[P]` only
- Every task names the exact files it touches

**Terminology**: task prose uses the spec words "sign in", "sign out", "renewal", "stock row",
and "movement". Module, route, field, and CSS identifiers keep their code spelling, including
`MANAGEMENT_API_ORIGIN`, `management.session.v1`, `management.refresh.v1`, `#/sign-in`,
`#/shifts`, `/api/auth/login/`, `/api/auth/refresh/`, `/api/auth/logout/`, and
`--color-primary`. In prose, "delivery" and "deliveries" are synonyms for a received movement,
matching the glossary and the `RECEIVED` movement type.

**JSDoc types**: wherever a task says "Every export carries a JSDoc block", that block includes `@param` for each named parameter and `@returns` for functions, or `@type` for non-function exports, per contract section 6.

## Path Conventions

Repository root project. The new static site lives under `management/` with source in
`management/src/` and browser tests in `management/tests/`. The canonical token file lives at
`design-tokens/palette.css`. The new Python source assert lives at
`tests/test_management_frontend.py`. Django commands run as `uv run python src/manage.py ...`;
pytest runs as `uv run pytest`; Node commands run inside `management/`.

The exact artifact shape, CSP directives, session protocol, routes, screen labels, API mapping,
palette rule, and browser test coverage are fixed in
[contracts/frontend.md](./contracts/frontend.md). Research decisions R1 to R13 live in
[research.md](./research.md).

---

## Phase 1: Setup

**Purpose**: the canonical palette file, the page shell, the management package and lockfile, the build and preview scripts, the source asserts, and the CI job scaffold.

- [ ] T001 Confirm the baseline from the repository root: run `git branch --show-current`, `docker compose ps mongo` (expected healthy), `uv run pytest` (record the passing test count), `uv run ruff check .`, `uv run ruff format --check .`, `node --version` (expected 22 or newer), and `npm --version`. Record the branch, test count, lint result, and Node version in `specs/008-management-frontend/tasks.md` so a later regression is visible. Do not proceed while the baseline is red.
- [ ] T002 [P] Create `design-tokens/palette.css` with a header comment naming it the single canonical token file from decision 45, and `:root` defining exactly six custom properties with the decision 45 values: `--color-primary: #F5B7A6`, `--color-secondary: #A9B88C`, `--color-dark-anchor: #3F4A32`, `--color-neutral: #FBF6EE`, `--color-text: #3A2A20`, `--color-accent: #C96F4A`. Within this feature, this is the only file that holds raw colour values; management markup, styles, scripts, and built non-token files contain none, and the shop and `3d-cafe` keep their existing colours. Do not edit the shop or `3d-cafe`. (FR-041)
- [ ] T003 [P] Create `management/package.json`: `"private": true`, `"type": "module"`, `"engines": {"node": ">=22"}`, scripts `build` (`node build.mjs`), `serve` (`node serve.mjs`), and `test` (`playwright test`), and only the development dependency `@playwright/test` pinned to the exact version `1.66.0` with no caret or tilde. Run `npm install` inside `management/` to generate `management/package-lock.json`, and include both files in the change set for the Kyaor to review. Update `.gitignore` with `management/node_modules/`, `management/dist/`, `management/test-results/`, and `management/playwright-report/` beside the `3d-cafe/` entries. Add no runtime dependency. (R1, R11, FR-046)
- [ ] T004 Create `management/src/origin.js` exporting the single shared exact-origin validator (with JSDoc `@param` and `@returns`), create `management/src/index.html` with one `#app` root, the meta Content Security Policy placeholder token that `build.mjs` replaces, and the four relative asset links in contract order: `<link rel="stylesheet" href="./palette.css">`, `<link rel="stylesheet" href="./styles.css">`, `<script src="./config.js"></script>`, and `<script type="module" src="./main.js"></script>` (no absolute or protocol-relative URL, no inline script, no inline style, and no inline event handler), then create `management/build.mjs` using Node built-ins only and importing that validator. The exact-origin rule accepts only: scheme `http` or `https`, one host, optional port, and no path, trailing slash, query, fragment, user info, or wildcard. Read the API origin from `MANAGEMENT_API_ORIGIN` or `--api-origin`; on an invalid value exit non zero with the exact diagnostic from contract section 1 and write no usable `config.js`. On success copy `management/src/**` to the output directory, copy `design-tokens/palette.css` to `palette.css`, write `config.js` with `globalThis.MANAGEMENT_CONFIG = Object.freeze({ apiOrigin: "<origin>", });`, and replace a meta Content Security Policy placeholder in `index.html` with the nine directives from the contract: `default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `img-src 'self'`, `connect-src <origin>`, `font-src 'self'`, `base-uri 'none'`, `form-action 'self'`, and `object-src 'none'` (no `frame-ancestors`). Never copy tests, package files, lockfile, or documentation. Accept an optional `--out <dir>` flag defaulting to `dist/`, so the source assert in T006 can build into a temporary directory. (R3, FR-041, FR-043, FR-044)
- [ ] T005 Create `management/serve.mjs` using the Node `http` module and importing the shared validator from `management/src/origin.js`. Serve only `GET` and `HEAD` from the built directory, default `dist/` and overridable with `--dir`; answer any other method with 405; map MIME types for HTML, CSS, and JavaScript; reject path traversal and unknown paths with 404; send the full ten directive Content Security Policy response header on every response, matching the meta policy plus `frame-ancestors 'none'`; accept `--port` (default 4173) and the same API origin input as T004 for `connect-src`, exiting non zero with the exact diagnostic from contract section 1 on an invalid value; print the listening address. This task depends on T004. (R3, R13, FR-043, FR-044)
- [ ] T006 Create `tests/test_management_frontend.py` as a database-free pytest module with the source asserts from contract section 6: the canonical token file defines exactly the six expected variables; `management/src/` and the built non-token files contain no raw colour literal (hex, rgb, hsl, or named palette colour), except the non-colour keywords `transparent` and `currentColor`; `management/src/` contains none of `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, `.style.`, or `setAttribute("style"`; every export in `management/src/*.js` and `management/src/screens/*.js` has a JSDoc block directly above it containing `@param` for each named parameter and `@returns` for functions (or `@type` for non-function exports); the build and preview server reference the shared `management/src/origin.js` validator, and the runtime `main.js` references it once that file exists; the built `index.html` references only relative assets in the contract order; the built artifact file list matches contract section 1 (`index.html`, `styles.css`, `palette.css`, `config.js`, `main.js`, every `management/src/*.js` module, and every `management/src/screens/*.js` module, with no test files, `package.json`, lockfile, or documentation); and the management build references no shop or `3d-cafe` source file. Gate the asserts by file presence so the module passes from Phase 1 while still covering every module once it arrives: the canonical token, raw colour, banned sink, and built `index.html` asset-order asserts always run over the files present; the JSDoc export assert runs for each existing `management/src/*.js` and `management/src/screens/*.js` module; the shared-validator assert checks `build.mjs`, `serve.mjs`, and `main.js` only once each file exists; and the built artifact file-list assert is skipped with `pytest.skip` until `styles.css`, `main.js`, and all eleven screen modules exist, then runs in full in T044. Build into `tmp_path` by invoking `node management/build.mjs --api-origin http://127.0.0.1:8000 --out <tmp>` so the built-file asserts never depend on a stale artifact. Add type hints to every helper (Constitution Principle 4) and keep the module Ruff clean. This task depends on T002, T004, and T005. (R12, FR-015, FR-041, FR-042, FR-044)
- [ ] T007 Update `.github/workflows/ci.yml`: add one `management` job beside `cafe` that sets up Node 22 with the `management/package-lock.json` npm cache, runs `npm ci` in `management/`, installs Playwright Chromium with system dependencies, starts a `mongo:8.0` single node replica set and initiates it the same way the `tests` job does, runs `MONGO_DB=coffeeshop_e2e uv run python src/manage.py migrate` and `MONGO_DB=coffeeshop_e2e uv run python src/manage.py create_admin --email e2e-admin@example.com --password e2e-password-123`, builds with `MANAGEMENT_API_ORIGIN=http://127.0.0.1:8000 npm run build`, and runs `npm test` in `management/`. Add an `actions/setup-node@v4` step with `node-version: 22` to the existing `tests` job so the pytest source assert can invoke `node management/build.mjs`, and leave the existing `lint` and `cafe` jobs unchanged; the existing pytest job also runs the new source assert. Keep the `management` job non-blocking until T044, for example with `continue-on-error: true` on that job or an equivalent job condition, and record beside the job that it is a Phase 1 scaffold expected to pass only after T019 and T020 land and the US1 suite passes after T021 to T023. T044 removes this temporary non-blocking condition and confirms the job is the blocking CI job. (R12, FR-046)

**Checkpoint**: a valid origin builds a self-contained `dist/` with the meta Content Security Policy, an invalid origin fails the build, the preview server sends the full response header, the gated source asserts that apply to the files present pass (the built `index.html` asset-order assert runs now, and the artifact file-list assert skips until T044), and the existing suite still passes.

---

## Phase 2: Foundational (blocking prerequisites for all stories)

**Purpose**: the shell, shared styles, safe DOM builder, formatters, permission map, UI
primitives, session state primitives, API client, router, boot, the sign-in screen shell, and
the Playwright scaffolding. No story screen can run before these exist.

- [ ] T009 [P] Create `management/src/styles.css` with layout and component rules for the shell, header, navigation, tables (`thead` and `tbody`), forms, buttons, alert region, loading status, empty state, pager, field errors, and the low flag. Every colour uses one of the six `var(--color-*)` variables, with only the non-colour keywords `transparent` and `currentColor` where needed, and the T006 raw colour assert exempts those two keywords. No raw colour value and no style attribute set from code. (R10, FR-041)
- [ ] T010 [P] Create `management/src/dom.js` with a safe element builder that creates nodes with `document.createElement`, assigns attributes through properties or safe attribute APIs, and adds children as text nodes or elements. Add helpers for text, buttons, labelled form inputs, field error containers (`data-field-error="<field-name>"`), and tables with `thead`/`tbody`. Every API string goes through `textContent` or a form control value. No banned HTML sink may appear. Every export carries a JSDoc block. (R5, FR-015)
- [ ] T011 [P] Create `management/src/format.js` with UTC display formatting that labels values `UTC`, UTC wall-time parsing and formatting between `YYYY-MM-DDTHH:MM` inputs and ISO instants with `Z`, the waste report day bound helpers (`YYYY-MM-DDT00:00:00.000Z` and `YYYY-MM-DDT23:59:59.999Z`), a Monday 00:00 UTC week window helper returning `from` and `to`, and a pass-through that returns API quantity, price, total, and count strings unchanged with no client-side numeric recalculation. Every export carries a JSDoc block. (R8, FR-018)
- [ ] T012 [P] Create `management/src/permissions.js` with the presentation role table from `data-model.md` covering `profile.read`, `profile.change`, `store.read`, `store.create`, `store.change`, `store.delete`, `account.read`, `account.create`, `account.change`, `account.deactivate`, `account.delete`, `employee.read`, `employee.create`, `employee.change`, `shift.read`, `shift.create`, `shift.change`, `shift.delete`, `stock.read`, `stock.record`, and the navigation-only `waste.read`, `activity.read`, and `orders.read` flags (waste and activity follow `stock.read`), plus the grantable role map: ADMIN may offer all five roles; REGIONAL_MANAGER and MANAGER only BARISTA and SUPERVISOR. Export lookup helpers, state in a comment that the map is presentation only and the API remains the authority, and put a JSDoc block on every export. (R7, FR-011, FR-012)
- [ ] T013 [P] Create `management/src/ui.js` with shared primitives: header showing the static app name `Coffee Shop Management`, a `<nav aria-label="Management">`, the user summary, and a `Sign out` button; the alert region with `role="alert"` and `data-error`; a loading status with `data-loading`; an empty state element with `data-empty` and text `Nothing to show.`; the pager with `Previous`, `Next`, `Page X of Y`, and a `First page` control for an invalid page; a confirmation helper using the browser `confirm` dialog whose message names the record before any request; and a helper that clears cached screen data. Every export carries a JSDoc block. (R5, R8, FR-014, FR-016)
- [ ] T014 Create `management/src/session.js` foundational state only: read, write, and remove the local storage key `management.session.v1` whose JSON holds exactly `refreshToken` (string) and `epoch` (positive integer); module-memory state for `accessToken`, `expiresIn`, `profile`, `epoch`, `route`, and `screenState`; exported accessors and a clear helper that wipes memory and `screenState`; BroadcastChannel `management.session.v1` open, send, and message subscription for `session` and `signed-out`; and a Web Lock helper for `management.refresh.v1`. Keep access tokens out of storage, URLs, DOM, logs, and error bodies. The sign-in, restore, renewal, sign-out, and password-pair lifecycle lands in T021. Every export carries a JSDoc block. (R6, FR-003, FR-004, FR-006, FR-007)
- [ ] T015 Create `management/src/api.js`: build every URL from the validated configured API origin plus path and never follow the server's absolute `next` URL; send `credentials: "omit"`; send `Authorization: Bearer <accessToken>` on protected calls only and never on sign-in, renewal, or sign-out; parse JSON and return empty for 204; normalize errors per the contract error table with the API `detail` string and the 400 field map as field errors; compute page URLs from `count` at 20 per page; never log or echo a token. Expose a hook that `session.js` registers for the coordinated 401 renewal and single retry, so the two modules have no import cycle and an original POST is never sent twice. Every export carries a JSDoc block. This task depends on T011, T013, and T014. (R8, FR-005, FR-013, FR-016, FR-045)
- [ ] T016 Create `management/src/router.js` with the eleven-route hash table from contract section 4, each signed-in route mapped to its screen module path loaded on demand through a guarded dynamic `import()` wrapped in try/catch (a missing module in an earlier phase renders a loading placeholder instead of breaking boot) and a client read capability used only for navigation display (`profile.read` for `#/profile`, `shift.read` for `#/shifts`, `stock.read` for `#/stock` and `#/stock/<stockId>/history`, `waste.read` for `#/waste`, `activity.read` for `#/activity`, `employee.read` for `#/employees`, `account.read` for `#/accounts`, `store.read` for `#/stores`, and `orders.read` for `#/orders`). Mount signed-in screens under one `main` element with cleanup on route change, route unknown hashes to `#/sign-in` when signed out and `#/shifts` when signed in, route protected hashes to `#/sign-in` when signed out, and let a direct hash visit always mount the screen request path so the API decides. Changing the hash updates the view without a full page load, back and forward work, and hash routes never carry a token. Every export carries a JSDoc block. This task depends on T012 and T013. (R4, FR-010, FR-011)
- [ ] T017 Create `management/src/main.js`: validate `globalThis.MANAGEMENT_CONFIG.apiOrigin` with the shared validator from `management/src/origin.js` before any request; when the value is missing or invalid render a configuration error in `#app` and send zero network requests; otherwise boot the shell, subscribe the session broadcast listeners, and start the router, which loads screen modules on demand through the guarded dynamic imports from T016. Every export carries a JSDoc block. This task depends on T004, T014, T015, T016, and T018. (R3, FR-043)
- [ ] T018 Create `management/src/screens/sign-in.js`: form with labels `Email` and `Password`, submit button `Sign in`, and the alert region. Submit calls `api.js` directly against `POST /api/auth/login/` as a Phase 2 placeholder that T021 replaces with the session sign-in path in `session.js`; a refusal shows the API `detail` as text (wrong email and wrong password use the API's identical message), a throttled answer shows the API `detail` with no automatic retry and no token or account data, and success routes to `#/shifts`. Also render the session-ended notice text `Your session has ended. Sign in again.` when the session reports it. Every export carries a JSDoc block. This task depends on T010, T013, T014, T015. (R6, FR-001, FR-002, FR-009)
- [ ] T019 [P] Create `management/playwright.config.js` and `management/tests/helpers.js`. The config uses Chromium only, an ignored `test-results/` and `playwright-report/` output, and `webServer` entries that build and serve the artifact with `serve.mjs` on `http://127.0.0.1:4173` using `MANAGEMENT_API_ORIGIN=http://127.0.0.1:8000`, plus Django `runserver` on port 8000 with `MONGO_DB=coffeeshop_e2e`, `TOKEN_ACCESS_LIFETIME_SECONDS=10` (10 seconds) so expiry is observable, `AUTH_LOGIN_THROTTLE_RATE=1000/min` and `AUTH_REFRESH_THROTTLE_RATE=1000/min` (each at least 1000 requests per minute, above the suite's request count), and `CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173`. The helpers seed records through the Playwright request context against the real admin API and sign in with `MANAGEMENT_E2E_ADMIN_EMAIL` and `MANAGEMENT_E2E_ADMIN_PASSWORD`, defaulting to the quickstart values. Add no package beyond `@playwright/test`. (R11, FR-046)

**Checkpoint**: the page boots with only `sign-in.js` present through the T016 guarded dynamic imports, an invalid config renders the configuration error with zero network requests, the shell and sign-in route render, and the source asserts that apply to the modules present pass with no HTML sinks or raw colour values; the gated artifact file-list and JSDoc asserts rerun in T044 after all modules exist.

---

## Phase 3: User Story 1 - A staff member signs in, keeps the session, and signs out (Priority: P1) MVP

**Goal**: the full session lifecycle: sign in, reload restore, one renewal and retry on access
token expiry, one shared renewal across tabs, sign out revoking and clearing other tabs, the
throttled and connection states, profile read and edit, and self-service password change.

**Independent Test**: Sign in as a store manager, reload the page, wait for the access token to
expire, call a protected screen, then sign out. Repeat with a wrong password, a revoked refresh
token, two open tabs renewing at the same moment, a throttled sign-in or renewal, and an unreachable API
during sign out.

### Tests for User Story 1

- [ ] T020 [US1] Create `management/tests/auth.spec.js` covering: sign in success shows the profile, role, store assignments, and opens `#/shifts`; wrong email and wrong password show identical text; a route-intercepted 429 on sign in shows the API detail, stops retries, displays no token or account data, and no manual `Retry` control is shown; a route-intercepted 429 on `/api/auth/refresh/` shows the API detail, stops retries, displays no token or account data, and no manual `Retry` control is shown; reload restores the session from a stored refresh token; reopening the site in a new tab restores the session from the stored refresh token without asking for credentials; access token expiry causes exactly one renewal and one successful retry; a POST is never sent twice on retry; two tabs hitting expiry at the same moment produce exactly one refresh request and no reuse revocation, and both tabs continue; sign out in one tab clears the other tab immediately so it cannot start another protected request; sign out with an unreachable API still clears local state and shows the revocation-not-confirmed notice; a 401 from renewal or a missing/corrupt stored token clears the session and shows the session-ended notice with no retry loop; the stored object holds only `refreshToken` and `epoch`; the access token is absent from local storage, session storage, page text, URL, console messages, and error text; and a profile password change adopts the returned pair and keeps the user signed in; the profile screen shows read-only role and resolved store names, editing `First name`, `Last name`, or `Email` with `Save profile` shows `Saved.` and updates the header summary from the API response, and a profile field error appears beside its field with the entered values retained; a renewal connection failure shows the exact connection message `Cannot reach the server. Check your connection and select Retry.`, renders a manual `Retry` control, keeps the request count unchanged until `Retry` is clicked, and does not loop; a 5xx response during renewal shows the exact server message `The server could not complete the request. Select Retry to try again.` with a manual `Retry` control, keeps the request count unchanged until `Retry` is clicked, and does not loop; and a signed-in user with no store assignments sees `#/shifts` open with an empty state rather than an error. This task depends on T019. Tests must fail before implementation. (FR-001 to FR-009, FR-019, SC-001, SC-007, SC-008, SC-011)
- [ ] T021 [US1] Complete `management/src/session.js` with the full lifecycle from contract section 3: sign in stores `{refreshToken, epoch: 1}`, keeps the access token and token-free profile in memory, broadcasts `session`, and routes to `#/shifts`; reload or new tab restore takes the Web Lock, adopts a newer broadcast session when present, otherwise calls `POST /api/auth/refresh/` with the stored token, writes the next epoch and new refresh token, fetches `/api/auth/me/` for the profile, and broadcasts the session; a protected 401 calls the coordinated renewal under `management.refresh.v1`, short-circuits when the tab already adopted a newer access token, otherwise renews once, writes storage, updates memory, broadcasts `session`, and retries the original request once; a second 401, a 401 from renewal, or a missing or invalid stored token clears storage, memory, and screen data, broadcasts `signed-out`, and routes to `#/sign-in` with the session-ended notice; sign out sends the refresh token to `POST /api/auth/logout/`, clears local state even when the API is unreachable with the revocation notice, broadcasts `signed-out`, and routes to sign in; a password-change pair from `PATCH /api/auth/me/` replaces stored and in-memory credentials, increments epoch, and broadcasts `session`; `session` and `signed-out` messages update or clear other tabs; a 429 during renewal keeps the stored session, shows the API `detail` as text, and stops automatic retries; a 5xx response or network failure during renewal keeps the stored session, shows the fixed server message `The server could not complete the request. Select Retry to try again.` for 5xx or the fixed connection message `Cannot reach the server. Check your connection and select Retry.` for a network failure from contract section 3 with a manual `Retry` control, and stops automatic retries until `Retry` is pressed; no background refresh timer exists; register the renewal hook in `api.js`. This task depends on T014, T015, T018. (R6, FR-003 to FR-009)
- [ ] T022 [US1] Complete the session wiring in `management/src/main.js`, `management/src/ui.js`, and `management/src/screens/sign-in.js`: render the header user summary and wire the `Sign out` button; adopt broadcast session changes and route other tabs to sign in on `signed-out` with all screen data cleared; show the session-ended notice on `#/sign-in`; render a manual `Retry` control only on a renewal or screen load 5xx or network failure, show the exact server message `The server could not complete the request. Select Retry to try again.` for 5xx or connection message `Cannot reach the server. Check your connection and select Retry.` for a network failure from contract section 3, and send no further request until `Retry` is pressed (no loop); show a throttled (429) response's API `detail` as text with no `Retry` control and no automatic retry; keep tokens out of the DOM, URL, console, and error text. This task depends on T017, T021. (FR-005, FR-007, FR-009)
- [ ] T023 [US1] Create `management/src/screens/profile.js`: read-only `Role` and `Stores` (store names resolved from `GET /api/stores/` where profile `store_ids` map, otherwise the id text), editable `First name`, `Last name`, `Email`, and optional `New password` with submit button `Save profile`. A successful save shows `Saved.` and updates the header summary from the API response; a non-blank password adopts the returned pair under the session contract and keeps the user signed in; field errors appear beside their fields with entered values retained; the profile shape stays the API profile without token fields. Every export carries a JSDoc block. This task depends on T016, T021, T022. (FR-008, FR-017, FR-019)

**Checkpoint**: the session lifecycle passes in Playwright, tokens never leak, and two tabs coordinate renewal and sign out.

---

## Phase 4: User Story 2 - Role and store limits shape what every screen offers (Priority: P1)

**Goal**: navigation and write controls follow the presentation map, forms offer only grantable
roles, visible stores, and valid choices, and an API refusal always shows the API detail with no
refused data, even when a route is opened directly or a control is bypassed.

**Independent Test**: Sign in as a barista and as a manager of one store, compare the navigation
and action controls, then open a store B record as the store A manager and a write action as the
barista and confirm the API's forbidden message with no record data.

### Tests for User Story 2

- [ ] T024 [US2] Create `management/tests/permissions.spec.js` covering: a barista sees no create, edit, delete, movement, count, or record mutation control on any screen; a manager of store A sees only store A choices in forms; navigation links match the role map labels and the barista never sees Accounts or Orders, and a store manager never sees Orders; role and store assignments changed by another admin make the next API answer decide the result instead of stale cached permissions; a manager opening a store B stock history or a store B filter sees the API forbidden message as text and no rows; a barista writing through a direct API call is refused by the API; account forms offer all five roles for an admin and only BARISTA and SUPERVISOR for a regional manager or manager; and a direct visit to a disallowed route mounts the screen and displays the API 403 detail with no data. This task depends on T019. Tests must fail before implementation. (FR-010 to FR-013, SC-003, SC-012)

### Implementation for User Story 2

- [ ] T025 [US2] Complete presentation gating in `management/src/permissions.js`, `management/src/router.js`, and `management/src/ui.js`: render navigation links only for screens the map allows (using `profile.read` for `Profile`, `shift.read` for `Shifts`, `stock.read` for `Stock`, `waste.read` for `Waste report`, `activity.read` for `Activity`, `employee.read` for `Employees`, `account.read` for `Accounts`, `store.read` for `Stores`, and `orders.read` for `Orders`), with the labels `Profile`, `Shifts`, `Stock`, `Waste report`, `Activity`, `Employees`, `Accounts`, `Stores`, `Orders`; use the read capability only for navigation display and always let a direct route call the API; add shared helpers that screens call to omit write controls and to limit role, store, account, employee, pool, and movement type choices. This task depends on T012, T016, T024. (R4, R7, FR-011, FR-012)
- [ ] T026 [US2] Complete the shared refusal path in `management/src/api.js` and `management/src/ui.js`: a 403 renders the API `detail` as text in the alert region, keeps the session, and exposes no refused record field; a role or store change is never bypassed with a cached profile; a 400 field map shows messages beside fields and unclaimed fields plus `detail` in the alert region with entered values retained; 404, 409, and 429 render the API detail per the contract error table; a 404 on a page past the end offers `First page`; a 5xx response or network failure shows the exact server or connection message from contract section 3 with a manual `Retry` control, keeps the session, and sends no further request until `Retry` is pressed. This task depends on T015, T025. (FR-010, FR-013)

**Checkpoint**: barista and manager surfaces match the role map, and direct out-of-scope requests show the API detail with no data.

---

## Phase 5: User Story 3 - Staff run the store schedule and shifts (Priority: P1)

**Goal**: a manager, supervisor, regional manager, or admin creates, edits, and deletes shifts for
employees in their reachable stores, and a barista reads the same schedule with no write controls.

**Independent Test**: Sign in as a manager of store A, create a shift, edit its end time, read it
as a barista of store A, then delete it. Repeat with overlapping shifts, a cross-midnight shift, a
shift longer than 12 hours, and an out-of-store employee.

### Tests for User Story 3

- [ ] T027 [US3] Create `management/tests/screens.spec.js` with the shift cases: a manager creates, edits, and deletes a shift through the real staff API with the confirmation text `Delete shift for <employee_name> at <start>?` and cancelling sends no request; a barista reads the schedule with no create, edit, or delete control; `Previous week`, `This week`, and `Next week` move Monday 00:00 UTC to the following Monday 00:00 UTC and requests send explicit `from` and `to` bounds; the store filter applies and persists across pages; a store B shift is not shown or editable by the store A manager; pagination, loading, and empty state follow the contract; and field errors for overlap, cross-midnight, longer than 12 hours, and out-of-store employee keep entered values and store nothing; after shift writes, update per FR-017; and the store and employee selector requests each load one bounded page with `page_size=100`. This task depends on T019. Tests must fail before implementation. (FR-017, FR-027, FR-028, SC-001, SC-002, SC-004)

### Implementation for User Story 3

- [ ] T028 [US3] Create `management/src/screens/shifts.js`: filter `Store` (all visible stores plus All stores from one bounded page with `page_size=100` of `/api/stores/`) with `Apply filters`; week controls `Previous week`, `This week`, `Next week` and a range text from Monday 00:00 UTC to the following Monday 00:00 UTC; read `GET /api/shifts/` with explicit `from`, `to`, selected `store`, and `page`; table columns `Employee`, `Store`, `Start (UTC)`, `End (UTC)`, `Actions`; write roles see `New shift` with form labels `Store`, `Employee` (choices from one bounded page with `page_size=100` of `GET /api/employees/?store=<storeId>` after store selection), `Start (UTC)`, `End (UTC)` as UTC wall time inputs sending ISO instants with `Z`, and `Create shift`; `Edit` shows employee and store read-only and edits only start and end with `Save shift`; `Delete` confirms before sending; gate all write controls through the T025 helpers and render loading, error, empty, and field errors per the contract. After every successful shift write, update the displayed schedule per FR-017. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T027. (FR-014, FR-017, FR-027, FR-028)

**Checkpoint**: a manager creates, edits, and deletes a shift; a barista reads the schedule with no write controls.

---

## Phase 6: User Story 4 - Admins and managers run accounts, stores, and employees (Priority: P2)

**Goal**: accounts, stores, and employees list, filter, and write through the real staff API where
the actor's role allows, with last-admin, duplicate, weak-password, role-escalation, and scope
refusals shown from the API.

**Independent Test**: Sign in as an admin, create a store, create a manager account in that store,
attach an employee profile with a hire date, change the hire date, deactivate the account, and
delete the store. Repeat as a regional manager and a manager to confirm the controls, and as a
barista to confirm no access.

### Tests for User Story 4

- [ ] T029 [US4] Extend `management/tests/screens.spec.js` with the accounts, stores, and employees cases: accounts list page by page with email, name, role, active state, and store assignments, and the role, active, and store filters apply; an admin creates, edits, deactivates, reactivates, changes a password, and deletes an account; a regional manager or manager is offered only grantable roles; a manager sees only scoped accounts and own store choices; a duplicate email, weak password, last-admin refusal, role escalation, and out-of-scope store show the API message with no partial save; stores list with name filter, create and edit for allowed roles, delete only for an admin after `Delete store <name>?`, and no delete control for other roles; employees list shows `user_email` only when returned, filters by store, creates a profile for an existing account omitting linked accounts from the choices, edits the hire date, and shows a barista names and hire dates with no write controls; an admin changing another account's password keeps their own session signed in and never displays token fields for the target; a signed-in user with no store assignments sees the accounts, stores, and employees screens open with empty states rather than errors; and after successful account, store, or employee writes, the screen updates per FR-017; and the account, store, and employee selector requests each load one bounded page with `page_size=100`. This task depends on T027. Tests must fail before implementation. (FR-008, FR-017, FR-020 to FR-026, SC-002, SC-012)

### Implementation for User Story 4

- [ ] T030 [P] [US4] Create `management/src/screens/accounts.js`: filters `Role` (`All roles` plus the five role values), `Active` (`All`, `Active`, `Inactive`), and `Store` (All stores plus visible stores from one bounded page with `page_size=100` of `/api/stores/`) with `Apply filters`; create roles see `New account`; table columns `Email`, `Name` (trimmed first and last name), `Role`, `Active` (`Active` or `Inactive`), `Stores`, `Actions`; actions `Edit`, `Deactivate` or `Reactivate` by row state, and `Delete` only for ADMIN, with confirms `Deactivate account <email>?` and `Delete account <email>?`; create form labels `Email`, `Password`, `Role`, `Stores` (checkbox fieldset labeled by store name), `First name`, `Last name`, `Create account`; edit form labels `Email`, `New password`, `Role`, `Stores`, `First name`, `Last name`, `Active`, `Save account` sending only changed fields and omitting a blank password; store choices in the create and edit forms come from one bounded page with `page_size=100` of `/api/stores/` limited to visible stores; gate controls and choices through the T025 helpers and show API refusals per the contract. After every successful write, update the screen per FR-017. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T029. (FR-014, FR-017, FR-020 to FR-022)
- [ ] T031 [P] [US4] Create `management/src/screens/stores.js`: filter `Name` with `Apply filters`; create roles see `New store`; table columns `Name`, `Address`, `Postal code`, `Actions`; actions `Edit` for roles that have `store.create` or `store.change`, and `Delete` only for ADMIN with confirm `Delete store <name>?`; create form labels `Name`, `Address`, `Postal code`, `Create store`; edit form uses the same labels with `Save store`; gate controls through the T025 helpers and render loading, error, empty, and field errors per the contract. After every successful write, update the screen per FR-017. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T029. (FR-014, FR-017, FR-023, FR-024)
- [ ] T032 [P] [US4] Create `management/src/screens/employees.js`: filter `Store` (visible stores from one bounded page with `page_size=100` of `/api/stores/`) with `Apply filters`; write roles see `Add employee`; table columns `Name`, `Email` rendered only when API rows include `user_email`, `Hire date`, `Actions` with `Edit` for write roles; create form labels `Account` (choices from one bounded page with `page_size=100` of `GET /api/accounts/`, omitting accounts already present in the loaded employee list) and `Hire date`, submit `Add employee`; edit form changes only `Hire date` with `Save employee`; gate controls through the T025 helpers and show API refusals per the contract. After every successful write, update the screen per FR-017. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T029. (FR-017, FR-025, FR-026)

**Checkpoint**: each screen completes its real API create, read, update, and delete flows where allowed, with role and last-admin refusals shown.

---

## Phase 7: User Story 5 - Staff read stock, record movements, and record counts (Priority: P2)

**Goal**: staff read stock rows, low stock, and stock history; recorders record delivery, waste
with a note, and shelf counts through the real staff API; displayed rows update from the API
response.

**Independent Test**: Sign in as a manager of store A, record a delivery, record waste with a
note, record a shelf count, then read the stock row's history. Repeat as a barista to confirm read
access without write controls, and with an invalid waste or overdraw to confirm the API message
is shown and the number is unchanged.

### Tests for User Story 5

- [ ] T033 [US5] Create `management/tests/inventory.spec.js` with the stock cases: stock list shows the contract columns with page navigation and store, pool, and product filters preserved across pages; low stock shows only `is_low` rows in API order and an empty state when none exist; a manager records `RECEIVED`, records `WASTE` with a note, and records a count, and the displayed row updates from the API response; a blank waste note, insufficient stock, and an instant earlier than the newest count show the API message, keep the form input, and change no displayed stock number; a branch pool never offers `SOLD` and an online pool choice is offered only to ADMIN and REGIONAL_MANAGER; the count form carries no type or quantity field; a barista reads stock, low stock, and history with no movement or count control; stock history shows `Kind`, `Type`, `Quantity`, `Counted`, `By`, `At (UTC)`, `Note` newest first with paging and a count row showing counted value only; a stock row or history outside the actor's stores shows the API forbidden message and no data; and the history route `#/stock/<stockId>/history` works with its back link; and the store and product selector requests each load one bounded page with `page_size=100`. This task depends on T019. Tests must fail before implementation. (FR-029 to FR-034, SC-002, SC-004, SC-012)

### Implementation for User Story 5

- [ ] T034 [P] [US5] Create `management/src/screens/stock.js`: view controls `Stock list` and `Low stock`; stock list filters `Store` (visible stores from one bounded page with `page_size=100` of `/api/stores/`), `Pool` (`All pools`, `BRANCH`, `ONLINE`), and `Product` (All products plus one bounded page with `page_size=100` of `/api/products/`) with `Apply filters`; low stock filters `Store` and `Apply filters`; table columns `Product`, `Unit`, `Pool`, `Store`, `Current stock`, `Last count`, `Last event (UTC)`, `Low`, `Actions`; an online row shows no store text and `Low` shows only when `is_low` is true; actions `History` and, for `stock.record` roles, `Record movement` and `Record count`; movement form labels `Product`, `Pool` (`BRANCH` for every recorder, `ONLINE` only ADMIN and REGIONAL_MANAGER), `Store` (shown only for `BRANCH`, visible stores from the bounded store page), `Type` (`RECEIVED` and `WASTE` for `BRANCH`, plus `SOLD` for `ONLINE`), `Quantity`, `Note`, `At (UTC)` (optional, omitted when blank) with `Record movement`; count form labels `Product`, `Pool`, `Store`, `Counted`, `Note`, `At (UTC)` with no type or quantity and `Record count`; after a successful write, update the displayed stock row per FR-017 and FR-033, show a status message, close the form, and reload the low stock view so rows no longer low disappear; on refusal keep input and match the contract error rendering. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T033. (FR-017, FR-029 to FR-033)
- [ ] T035 [P] [US5] Create `management/src/screens/stock-history.js`: heading `Stock history`, a `Back to stock` link, read `GET /api/stock/<id>/events/` with `page`, table columns `Kind`, `Type`, `Quantity`, `Counted`, `By`, `At (UTC)`, `Note`, and `Previous`/`Next` paging. A count row shows its counted value and no movement type or quantity; a forbidden response shows the API `detail` and no event rows; loading, error, empty, and invalid page (`First page`) follow the contract. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T033. (FR-034)

**Checkpoint**: movement, count, history, and low stock work as staff roles, and invalid writes show the API message without changing display.

---

## Phase 8: User Story 6 - Staff read the waste report and activity feed (Priority: P2)

**Goal**: the waste report shows the chosen UTC date range with filters, per-item totals, and
the exact grand total string; the activity feed shows the newest stock changes mixed together,
page by page.

**Independent Test**: Record waste and other changes across two items and two dates, then read
the waste report for one day, both days, and a store filter, and page through the activity feed.
Confirm totals, ordering, empty results, and validation refusals.

### Tests for User Story 6

- [ ] T036 [US6] Extend `management/tests/inventory.spec.js` with the waste report and activity feed cases: the report defaults to the current UTC date and sends the inclusive day bounds with the selected store and product; waste events appear page by page with `At (UTC)`, `Product`, `Unit`, `Store`, `Pool`, `Quantity`, `By`, `Note`, the totals table with `Product`, `Unit`, `Total`, `Events`, and `Grand total: <grand_total>` from the API string; an empty range shows the empty state, an empty totals table, and `Grand total: 0` with no error; missing or inverted bounds show the API field errors and preserve the chosen dates; an out-of-scope store filter shows the API forbidden message and no rows; the activity feed shows `At (UTC)`, `Product`, `Kind`, `Type`, `Quantity`, `Counted`, `Store`, `Pool`, `By`, `Note` newest first with mixed kinds, filters, paging, and an empty state; a decimal quantity or total and a timestamp with a nonzero UTC offset assert the API's exact decimal string with no client-side recalculation and show the instant under an explicit `UTC` label; and a barista reads both with no write controls; and the store and product filter requests each load one bounded page with `page_size=100`. This task depends on T033. Tests must fail before implementation. (FR-018, FR-035 to FR-038, SC-002, SC-004)

### Implementation for User Story 6

- [ ] T037 [P] [US6] Create `management/src/screens/waste.js`: labels `Start date (UTC)` and `End date (UTC)` defaulting to the current UTC date, `Store` and `Product` defaulting to all and each choice list loading one bounded page with `page_size=100` from `/api/stores/` and `/api/products/`, button `Run report`; send `start=YYYY-MM-DDT00:00:00.000Z` and `end=YYYY-MM-DDT23:59:59.999Z` plus `store` and `product` when selected; events table columns `At (UTC)`, `Product`, `Unit`, `Store`, `Pool`, `Quantity`, `By`, `Note`; totals table columns `Product`, `Unit`, `Total`, `Events`; text `Grand total: <grand_total>` with the exact API string; events paging; empty range shows the empty state, empty totals table, and `Grand total: 0`; missing or inverted bounds show the API field errors and preserve the chosen dates; out-of-scope refusal shows the API detail and no rows. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T036. (FR-035, FR-036, FR-038, FR-018)
- [ ] T038 [P] [US6] Create `management/src/screens/activity.js`: filters `Store` and `Product` (each choice list one bounded page with `page_size=100` from `/api/stores/` and `/api/products/`) with `Apply filters`; table columns `At (UTC)`, `Product`, `Kind`, `Type`, `Quantity`, `Counted`, `Store`, `Pool`, `By`, `Note`; newest first as returned by the API, `Previous`/`Next` paging, empty state, loading and error states, and an out-of-scope refusal showing the API detail with no rows. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T036. (FR-037, FR-038)

**Checkpoint**: the range, totals, empty range, validation errors, and mixed timeline match the API.

---

## Phase 9: User Story 7 - An authorized actor reads the staff order list (Priority: P3)

**Goal**: an admin or regional manager reads online orders newest first, page by page, with the
embedded item lines, and everyone else sees the API refusal and no order data.

**Independent Test**: Sign in as an admin with placed orders, read the order list and embedded
lines, page to the next page, then sign in as a manager and confirm the API forbidden message.

### Tests for User Story 7

- [ ] T039 [US7] Create `management/tests/orders.spec.js`: an admin reads orders newest first with paging, `Reference`, `Status`, `Placed (UTC)`, `Total`, and embedded lines with item name, quantity, unit, and unit price; an order line with a decimal unit price and an order placed instant with a nonzero UTC offset assert the API's exact decimal price string with no client-side recalculation and show the instant under an explicit `UTC` label; no create, edit, or delete control and no filters are offered; an empty order list shows the empty state; a manager or barista opening `#/orders` directly sees the API forbidden message and no order rows. This task depends on T019. Tests must fail before implementation. (FR-039, FR-040, SC-002, SC-003)

### Implementation for User Story 7

- [ ] T040 [US7] Create `management/src/screens/orders.js`: read-only list with `GET /api/orders/` and `page`, no filters and no write controls; table columns `Reference`, `Status`, `Placed (UTC)`, `Total`, `Items` with a nested list showing the stored name, quantity, unit, and unit price from the API; `Previous`/`Next` paging; a refusal shows the API `detail` and no order rows; loading, error, and empty states follow the contract. Every export carries a JSDoc block. This task depends on T015, T016, T025, T026, T039. (FR-039, FR-040)

**Checkpoint**: an allowed actor reads the list, and a manager or barista sees the API refusal with no order data.

---

## Phase 10: User Story 8 - The management site deploys on its own origin with the shared palette (Priority: P2)

**Goal**: the security, origin, markup safety, CSP, palette, and deploy rules are verified in the
browser suite and the deploy guide, and the quickstart and full verification results are recorded.

**Independent Test**: Build and serve the artifact from a fresh deploy configuration, sign in,
call a protected screen, and inspect headers, network requests, rendered markup, storage, and
colours. Confirm no third-party request leaves the configured origins, the CSP is present, markup
renders as text, and management markup, styles, scripts, and built non-token files hold no raw colour values.

### Tests for User Story 8

- [ ] T041 [P] [US8] Create `management/tests/security.spec.js` covering: the response carries the full ten directive Content Security Policy header and the built page carries the nine directive meta fallback (no `frame-ancestors`); every request origin is the frontend origin or the configured API origin with zero third-party requests and no console or CSP violations during normal flows; every API request carries no `Cookie` header and the browser context stores no cookies (matching `credentials: "omit"` on protected, sign-in, renewal, and sign-out requests); markup characters such as `<b>`, quotes, and a script-shaped string in product, employee, account, store, and note names render as literal text on every screen that shows them with no inserted element and no script execution; a missing or invalid `MANAGEMENT_CONFIG.apiOrigin` renders the configuration error with zero network requests; an invalid origin makes the build exit non zero and write no usable `config.js`; the preview server returns 404 for path traversal and unknown paths, returns 405 for methods other than GET and HEAD, and `serve.mjs` exits non zero on an invalid origin; and a palette edit in `design-tokens/palette.css` plus rebuild updates `dist/palette.css` with no other management edit; a screen-load 5xx or network failure shows the exact server or connection message from contract section 3 with a manual `Retry` control, keeps the request count unchanged until `Retry` is clicked, and does not loop; and a user with no store assignments signs in and every allowed screen opens with an empty state rather than an error. This task depends on T019 and T040. This is the US8 verification phase and is exempt from the tests-first rule (see Dependencies and Execution Order). (FR-015, FR-041, FR-043 to FR-045, SC-005, SC-006, SC-009)

### Implementation for User Story 8

- [ ] T042 [P] [US8] Create `management/DEPLOY.md`: the host-neutral build command with `MANAGEMENT_API_ORIGIN`, the artifact file list, the exact Content Security Policy response header template (ten directives matching the meta policy plus `frame-ancestors 'none'`), the API `CORS_ALLOWED_ORIGINS` entry for the management origin, the TLS requirement from decision 43, and the note that no hosting provider account or public URL is part of this feature. This task depends on T004, T005. (R13, FR-043, FR-044)
- [ ] T043 [US8] Verify the palette source rule and untouched surfaces: confirm every management colour references one of the six variables and, within this feature, `design-tokens/palette.css` is the only file holding raw colour values while management source and built non-token files contain none apart from the non-colour keywords `transparent` and `currentColor`, and the shop and `3d-cafe` keep their existing colours; record the feature's base commit as `<base>` from `git merge-base master HEAD`, confirm `git status --porcelain -- src/apps/shop 3d-cafe` and `git diff --stat -- src/apps/shop 3d-cafe` show no change, and confirm `git diff --stat <base>..HEAD -- src/apps/shop 3d-cafe` shows no change; extend `tests/test_management_frontend.py` only if a concrete source-level gap remains: an existing management source or built non-token file is not covered by the raw colour, palette variable, banned sink, JSDoc, or artifact file-list assert, or an existing assert does not match FR-041 or FR-042; and record the check in `specs/008-management-frontend/tasks.md`. This task depends on T009, T042. (FR-041, FR-042, SC-009)
- [ ] T044 [US8] Run the full verification from the repository root: `uv run pytest` (record the passing test count including `tests/test_management_frontend.py`, and confirm the T006 source asserts pass with all modules present: artifact file list, JSDoc tags, palette scope, and built `index.html` asset order), `uv run ruff check .`, and `uv run ruff format --check .`; then run `npm test` inside `management/` against Docker Compose MongoDB (record the Playwright pass count, confirm the CI `management` job runs the same steps, remove the temporary `continue-on-error: true` or equivalent scaffold condition added in T007, and confirm the management job is the blocking CI job). Fix failures only in feature files; add no backend migration, route, or permission change. Record the results in `specs/008-management-frontend/tasks.md`. This task depends on T041, T042, T043. (FR-046, SC-013)
- [ ] T045 [US8] Run `specs/008-management-frontend/quickstart.md` end to end against a running Django server and the Compose MongoDB, and record every observed result in `specs/008-management-frontend/tasks.md` the way 007 T023 records evidence: the valid-origin build, the invalid-origin failure, the preview server header, the signed-in walk (sign in, profile and password, accounts, stores, employees, shifts, stock movement and count, waste report, activity feed, orders), the barista and out-of-scope checks, two-tab sign out and renewal, markup safety, CSP and request origins, the palette rebuild, the isolated browser suite, and the full pytest and Ruff verification. Confirm the shop and the 3D cafe still pass their tests unchanged. If a step cannot run, record the exact reason there. This task depends on T044. (SC-001, SC-002, SC-010)

**Checkpoint**: the full browser suite passes in CI, the deploy guide is complete, the quickstart results are recorded, and the shop and 3D cafe are unchanged.

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: starts immediately.
- **Foundational (Phase 2)**: depends on Setup and blocks every user story.
- **User Story 1 (Phase 3)**: depends on Foundational; its session lifecycle and profile screen are prerequisites for the later stories' signed-in flows.
- **User Story 2 (Phase 4)**: depends on US1; its presentation helpers and shared refusal path are used by every screen from US3 onward.
- **User Story 3 (Phase 5)**: depends on US2.
- **User Story 4 (Phase 6)**: depends on US3 only because T029 appends to `management/tests/screens.spec.js`; its three screens can be built once T029 exists.
- **User Story 5 (Phase 7)**: depends on US2.
- **User Story 6 (Phase 8)**: depends on US5 only because T036 appends to `management/tests/inventory.spec.js`.
- **User Story 7 (Phase 9)**: depends on US2.
- **User Story 8 (Phase 10)**: depends on all screens existing (T040) for the security flows, and on Setup for the build and preview scripts.
- **CI scaffold (T007)**: T007 edits `.github/workflows/ci.yml` and depends for a green run on T003 (`management/package-lock.json`), T004 (`management/build.mjs`), T005 (`management/serve.mjs`), T019 (`management/playwright.config.js`), and T020 (`management/tests/auth.spec.js`). Keep the `management` job non-blocking until T044; the Phase 1 checkpoint checks only the existing suite.
- **US1 sign-in seam (T018 to T021)**: T018 in Phase 2 renders the sign-in screen and calls `api.js` directly against `POST /api/auth/login/` as a placeholder; T021 in Phase 3 replaces that submit path with the full `session.js` sign-in lifecycle. T021 depends on T018, so the Phase 2 checkpoint "the page boots" does not require a working session lifecycle.

### Within Each User Story

- Tests are written first and must fail before implementation.
- US8 (Phase 10) is a verification phase: T041 depends on T040, so it is exempt from the tests-first rule.
- Shared modules and helpers exist before a screen uses them.
- A story's checkpoint is validated before moving to the next priority.

### Parallel Opportunities

- T002 (canonical palette) and T003 (package and lockfile) touch different files and can run
  together. T004 creates the shared origin validator and build script; T005 and T006 depend on
  T004 (T006 also on T002 and T005).
- In Phase 2, T009 through T013 touch different files and can run together. T015 waits for
  T011, T013, and T014; T017 waits for T004, T014, T015, T016, and T018; T018 waits for T010,
  T013, T014, T015; T019 touches only Playwright files.
- T030, T031, and T032 (accounts, stores, employees screens) touch different files and can run
  together after T029.
- T034 and T035 (stock and history screens) touch different files and can run together after
  T033. T037 and T038 (waste and activity screens) touch different files and can run together
  after T036.
- T041 and T042 touch different files and can run together once T040 and T005 exist; T043
  follows T042. T044 and T045 are verification passes that may read and edit feature files, so
  run them sequentially after T043.

---

## Parallel Example: User Story 4

```bash
# After T029 extends management/tests/screens.spec.js, build the three screens together:
Task: "Create management/src/screens/accounts.js"
Task: "Create management/src/screens/stores.js"
Task: "Create management/src/screens/employees.js"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Complete Phase 1 setup and Phase 2 foundational tasks.
2. Complete Phase 3 US1 through T023.
3. **STOP and VALIDATE**: run `management/tests/auth.spec.js` and confirm sign in, restore,
   renewal, cross-tab sign out, and the profile screen work independently of the other screens.

### Incremental Delivery

1. Setup, canonical palette, build, preview server, source asserts, and CI job.
2. Foundational shell, shared modules, and Playwright scaffolding.
3. US1 session lifecycle and profile.
4. US2 presentation map and shared refusal path.
5. US3 shifts, then US4 accounts, stores, employees.
6. US5 stock, then US6 waste report and activity feed.
7. US7 orders.
8. US8 security suite, deploy guide, full verification, and quickstart evidence.

### Parallel Team Strategy

With multiple developers, complete Setup and Foundational together. US1 is the shared base, and
US2 supplies the gating helpers every screen uses. After US2, the account, store, and employee
screens can be built in parallel, and the stock and history screens can be built in parallel
once the stock tests exist. Keep the files listed per task disjoint during parallel work.

---

## Notes

- [P] tasks can run in parallel with other [P] tasks in the same phase after that phase's tests-first task completes when that phase has one (different files).
- Every screen task names the exact module path and gates controls through the T025 helpers.
- The browser test files are built incrementally: `screens.spec.js` (US3, then US4) and
  `inventory.spec.js` (US5, then US6) append to one file per suite, so their appending tasks are
  serialized.
- No backend migration, route, permission, CORS, shop, or `3d-cafe` change belongs in this
  feature.
- T020 remains the canonical token leak suite; T041 covers the deploy, CSP, origin, and storage
  configuration angles. The no-store-assignments empty state case widens on purpose: T020 covers
  `#/shifts`, T029 covers accounts, stores, and employees, and T041 covers every allowed screen.
