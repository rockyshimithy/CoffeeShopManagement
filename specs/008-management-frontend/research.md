# Research: M7 Management Platform Frontend

Phase 0 decisions. Each entry states the decision, why it wins here, and what was rejected.
The decisions resolve the technical unknowns in the spec and in the 2026-12-16
clarifications, including the host-neutral deploy scope and the browser test suite.

## R1. A top-level `frontends/management/` static site in plain ES modules with a Node built-in build

**Decision**: add a top-level `frontends/management/` folder holding `src/` ES2022 modules, `index.html`,
`styles.css`, a Node built-in `build.mjs`, a Node built-in `serve.mjs`, Playwright config, tests,
and deploy notes. `build.mjs` copies the source modules and stylesheet to `dist/`, copies the
canonical token stylesheet to `dist/palette.css`, writes `dist/config.js` from the validated API
origin, and writes the meta Content Security Policy into `dist/index.html`. No framework, no
bundler, and no runtime JavaScript dependency are added. Node 22 or newer is the build and test
runtime, matching the existing `cafe` CI job; the current machine has Node 26.15.0 and npm
11.21.3.

**Rationale**: the three surfaces deploy independently (decision 43), so the management site owns
its own folder and build. The screens are tables and forms, not a reactive application shell, so
plain modules plus a small DOM helper are smaller and easier to audit than a framework. Serving
the modules unbundled is valid because the browser loads only same-origin files allowed by
`script-src 'self'`; no third-party package is bundled or fetched. Node built-ins cover copying
and substitution, so the only new dependency is the browser test runner, which never ships.

**Alternatives considered**: React, Vue, Svelte, or Lit (new runtime dependency, toolchain, and
bundle for forms and tables); esbuild bundling (the `frontends/3d-cafe` build needs it to inline `three`,
but management has no package to inline, so Node built-ins suffice); server-rendered Django pages
(decision 43 makes the management frontend a separate static deploy); generating the site from a
Python build command (couples the frontend deploy to the Django environment).

## R2. One canonical token file at `design-tokens/palette.css`

**Decision**: create `design-tokens/palette.css` at the repository root as the single canonical
token file required by decision 45. It defines the six palette roles as CSS custom properties on
`:root`: `--color-primary`, `--color-secondary`, `--color-dark-anchor`, `--color-neutral`,
`--color-text`, and `--color-accent`. Within this feature only this file contains raw colour
values; the shop and 3D cafe keep their existing values. The build copies
it to `frontends/management/dist/palette.css`; `frontends/management/src/index.html` links `./palette.css` before
`./styles.css`; management styles and scripts consume only the variables. The shop and 3D cafe
are not edited in this feature.

**Rationale**: a CSS custom property file is directly consumable by the browser with no generator,
matches decision 45's CSS variable rule, and keeps the only raw values in one file. A palette
change edits only that file and then a rebuild copies it into the static artifact. The future
retrofit of the shop and the 3D scene can consume the same file, with the 3D JavaScript module
generated when that surface is retrofitted.

**Alternatives considered**: a JSON token file plus a generator for CSS now (extra build code for
one consumer); shared CSS variables duplicated in each frontend (violates one canonical file);
creating a JavaScript token module for the 3D scene now (the 3D scene is out of scope and an
unused generated file would drift).

## R3. One validated API origin drives config, meta CSP, and the deployed CSP header

**Decision**: `MANAGEMENT_API_ORIGIN` is the single deployment input. It must be an exact
`http://` or `https://` origin with a host and optional port, with no path, query, fragment,
trailing slash, or wildcard. One shared module, `frontends/management/src/origin.js`, implements the
exact-origin validator and is imported by `build.mjs`, `serve.mjs`, and `frontends/management/src/main.js`.
`build.mjs` validates it, fails the build when it is invalid, writes `dist/config.js` with `globalThis.MANAGEMENT_CONFIG = Object.freeze({ apiOrigin: "..." })`,
and writes `dist/index.html`'s meta Content Security Policy with that origin in `connect-src` and
`img-src 'self'`. The committed default for local development is a loopback origin on port 8000.
`serve.mjs` takes the same origin, sets the full response header Content Security Policy from
decision 41 on every page, and serves only the built artifact. `frontends/management/DEPLOY.md` records the
exact header value and the build command so any static host can serve the artifact. The CSP
meta tag contains the nine directives that support meta, omitting `frame-ancestors`; the response
header contains all ten directives. No inline script, inline style, inline event handler, or
third-party resource is allowed.

**Rationale**: the frontend must call only the configured API origin and must fail closed on a
bad value. Generating both the runtime config and the meta policy from one validated value keeps
them from disagreeing. Because the static artifact cannot set HTTP headers by itself, the deploy
instructions carry the same header value and the local preview server proves the header path in
tests. Keeping the header and meta identical in directives means a host that only supports one of
them still enforces the policy.

**Alternatives considered**: a committed `config.js` rewritten by hand at deploy (easy to leave
the meta policy stale); `connect-src *` or a wildcard origin (forbidden by decision 41 and the
spec); reading a JSON file at runtime (an extra request and extra CSP rule); setting header values
from a provider specific plugin (the deploy stays host neutral).

## R4. Hash routing with one route table and API authority on every screen

**Decision**: use hash routes in one `index.html`, with routes `#/sign-in`, `#/profile`,
`#/shifts`, `#/stock`, `#/stock/<stockId>/history`, `#/waste`, `#/activity`, `#/employees`,
`#/accounts`, `#/stores`, and `#/orders`. The default signed-in route is `#/shifts`; an unknown
route goes to sign-in when signed out, otherwise to the default. A route table in `router.js`
maps each route to a screen module and a client read capability used for navigation display.
A direct visit to a route the client map says is unavailable still mounts the screen shell and
lets the API refusal render the forbidden message, so the browser never hides an API decision
behind a client-side block. Navigation uses hash changes so the host needs no rewrite rule.

**Rationale**: a host-neutral static deploy can serve one page from any path without a fallback
rewrite. Hash routes also survive reloads with the correct view and work in Playwright without a
custom server. Letting the direct route call the API and show its refusal satisfies FR-010 and
SC-003 and avoids a second authorization implementation.

**Alternatives considered**: History API routing (needs host rewrite configuration and breaks on
plain static hosts); separate HTML files per screen (repeats header, session, and CSP plumbing);
a query-string only router (poorer back/forward and deep-link behavior).

## R5. A small DOM builder with text-only rendering and no HTML sink

**Decision**: create `dom.js` with one element builder that creates nodes with
`document.createElement`, assigns attributes through properties or safe attribute APIs, and adds
children as text nodes or elements. Every API-supplied string goes through `textContent` or a
form control value. `frontends/management/src` contains no use of `innerHTML`, `outerHTML`,
`insertAdjacentHTML`, `document.write`, `eval`, `new Function`, inline script, inline style, or
inline event handler. Styling uses classes from `styles.css`; `hidden` toggles visibility, and no
JavaScript sets `.style` properties. Destructive actions ask for confirmation through the
browser's native confirmation with a message that includes the record name as text.

**Rationale**: building nodes directly makes the banned HTML sinks impossible to reach by habit
and makes markup in names, notes, and errors render as literal characters. It also avoids
template parsing and satisfies `style-src 'self'` without style attributes. Native confirmation
is keyboard accessible and needs no extra DOM state; tests can answer it with the standard dialog
handler.

**Alternatives considered**: HTML template strings and an escaping helper (one missed escape is
an injection, and the banned APIs are clearer to ban outright); a virtual DOM library (new
dependency and its own escaping path); custom modal markup for confirmations (more DOM and focus
work for no required behavior).

## R6. Session state uses one browser storage key, memory tokens, Web Locks, and BroadcastChannel

**Decision**: store one JSON object in local storage under a versioned key,
`management.session.v1`, holding only `{refreshToken, epoch}`. Keep the access token, the current
profile, and `expiresIn` only in module memory. Never write the access token, password, or profile
to persistent storage, the URL, the DOM, logs, or error text. Same-origin tabs share the session
through a `BroadcastChannel` named `management.session.v1` and serialize renewal through a Web
Lock named `management.refresh.v1`. A protected request that receives 401 calls the session's
renewal function with the access token it used. Inside the lock, if the in-memory access token
is already newer than the failed one, the tab retries with it; otherwise it re-reads the stored
refresh token, calls `POST /api/auth/refresh/` once, writes the new refresh token and incremented
epoch to local storage, updates memory, broadcasts the new session to the other tabs, and
retries the original request once. A second 401, a renewal refusal, or a missing stored token
clears local storage, broadcasts a signed-out event, and returns to sign in with a session-ended
notice. A throttled (429) renewal response keeps the stored session, shows the API `detail`
message as text, and stops automatic retries. A renewal 5xx response or network failure keeps the
stored session, shows the fixed message from contract section 3 (`The server could not complete
the request. Select Retry to try again.` for 5xx, `Cannot reach the server. Check your connection
and select Retry.` for a network failure) with a manual `Retry` control, and stops automatic
retries until `Retry` is pressed. Sign out calls the logout route
with the refresh token, clears storage and memory, and broadcasts a signed-out event that clears
every other tab's session immediately; already in-flight requests may finish, and the server
still accepts the old access token until its short lifetime ends. A new tab or reload restores
the session by taking the same lock and renewing with the stored refresh token, adopting a
broadcast result if another tab already renewed. A self-service password change replaces the
stored epoch and memory tokens from the response pair.

**Rationale**: Web Locks provide real cross-tab mutual exclusion, which localStorage flags alone
cannot guarantee. BroadcastChannel carries the new in-memory access token to every tab without
persisting it, satisfying both the memory-only rule and the single-renewal requirement. The
lock plus the epoch check turns simultaneous 401s into one renewal request, and a second 401
is a clear session end instead of a loop. Loopback and HTTPS are secure contexts, so Web Locks is
available locally and under the required TLS deploy. The 007 backend has no grace window, so
coordination on the client is the only safe way to use rotation.

**Alternatives considered**: a fixed refresh interval (wastes requests and still races on tab
wake); a localStorage flag as a lock (two tabs can both set it); persisting the access token so
tabs can read it (violates the memory-only rule and SC-007); using refresh reuse detection as the
coordination mechanism (revokes the whole family and signs the person out); letting a new tab
read another tab's token through a cross-tab handshake only (BroadcastChannel already supplies
the same signal, and a lock plus stored token covers the no-tab case).

## R7. A client permission map for presentation only

**Decision**: add `permissions.js` with the role to action table from the identity matrix and the
grantable role map. The table is used only to decide which navigation links and write controls
are rendered and which roles and stores appear in forms. Every successful and refused operation
still comes from the API. The map covers `store.create`, `store.change`, `store.delete`,
`account.read`, `account.create`, `account.change`, `account.deactivate`, `account.delete`,
`employee.read`, `employee.create`, `employee.change`, `shift.read`, `shift.create`,
`shift.change`, `shift.delete`, `stock.read`, `stock.record`, and the presentation flag for the
orders screen. It contains no security decision.

**Rationale**: the API has no capability endpoint and this feature adds no backend routes. The
M7 exit criteria require write controls the actor's role cannot use not to be offered, so the
presentation map must exist on the client. Keeping it tiny and documented as presentation-only,
with the server still authoritative, avoids a false sense of security and makes source review
straightforward.

**Alternatives considered**: adding a `/api/me/capabilities/` route (backend change out of scope
and another source of truth); hiding controls only after a 403 (violates FR-011 and the exit
criteria); encoding permissions in the access token or profile (backend change out of scope).

## R8. The API client owns origin, errors, pagination, and UTC presentation

**Decision**: `api.js` builds every request URL from the validated configured API origin plus the
existing path, sends `Authorization: Bearer` only on protected calls, sends
`credentials: "omit"`, and parses JSON or returns empty for 204. It reads the API's `detail`
string for non-field errors and its field map for validation errors, and never logs a token or
puts a response body into the DOM except through the UI's text nodes. Every list passes an
explicit `page` query parameter and keeps the server's default page size of 20; total pages are
computed from `count`, and the client constructs page URLs from the configured origin instead of
following the server's absolute `next` URL. Timestamps are displayed in UTC with an explicit
`UTC` label, using the exact values returned by the API; quantities, prices, and totals are shown
as the API strings without client-side recomputation. Date and time form inputs are labeled UTC
and compose ISO 8601 instants with a `Z` suffix. Waste report date fields send the first and last
millisecond of the chosen UTC day, inclusive, as the existing contract specifies. A 409 stock
conflict shows the API message and leaves the form ready for a manual resubmit; a network failure
shows a connection message with a manual retry and no loop.

**Rationale**: constructing pagination from the configured origin and `count` keeps the strict
"only the configured API origin" rule intact even if a proxy rewrites URLs in `next`. UTC
matches the project time zone established by 002 and 004, so a manager's midnight validation and
a report day boundary agree with what they see. Exact string display avoids rounding drift and
matches the decimal contract. One error normalization point keeps every screen consistent.

**Alternatives considered**: following `next` URLs verbatim (trusts server generated host and
scheme); converting to the browser time zone (disagrees with shift validation and report day
boundaries); re-parsing quantities into JavaScript numbers (loses exact decimal strings and can
show drift); logging errors with request objects (risks token leaks).

## R9. Screen forms and selectors use the existing staff API filters

**Decision**: every screen calls the existing staff routes documented in 001 to 007 contracts,
with no new backend route and no screen data hardcoded. Selectors that need choices (stores,
accounts for employee profiles, employees for a shift's store, products for stock forms) load a
single bounded page with `page_size=100` from the relevant existing route: stores from
`/api/stores/`, accounts from `/api/accounts/`, employees from `/api/employees/?store=...`, and
products from `/api/products/`. Screens do not page through arbitrary result sets to fill a
selector. Employee creation filters out accounts that already appear in the loaded employee list
where one is available; the API still refuses duplicates. Account edit sends only changed fields,
so a manager editing their own account does not send an unchanged role the API would refuse as
ungrantable. Schedule week navigation uses Monday 00:00 UTC to the following Monday 00:00 UTC and
sends explicit `from` and `to` bounds. Stock movement forms offer `RECEIVED` and `WASTE` for a
branch pool, never `SOLD`; the online pool choices are offered only for roles that can reach
every store and the API remains the final gate. Counts carry no type or quantity. Orders nav is
shown for ADMIN and REGIONAL_MANAGER only, while a direct route always asks the API and shows its
refusal for anyone who does not reach every store.

**Rationale**: the backend contracts already define the filters, field names, paging, and
validation messages; reusing them keeps the frontend thin and makes the browser tests exercise
the real rules. Bounded selector pages satisfy the no-unbounded-list rule without hiding a
needed form choice for the demo scale. Sending only changed fields avoids surprising backend
refusals on self edits.

**Alternatives considered**: loading all pages into dropdowns (unbounded requests); adding a
dedicated lightweight lookup route (backend change out of scope); hardcoding store, role, or
product lists (drift and stale data); filtering results in the browser after loading a full list
(leaks nothing but wastes requests and can show wrong pages).

## R10. Palette roles guide the management stylesheet without raw colour values

**Decision**: management CSS uses only the six CSS variables and neutral keywords where a value
is not a palette choice (`transparent`, `currentColor`). The neutral and primary roles carry most
backgrounds and surfaces, secondary supports highlighted or low emphasis surfaces, dark anchor
and text carry headings and readable text, primary marks primary actions, and accent marks
attention, destructive warnings, and low stock. No hex, rgb, hsl, or named palette colour
literal appears in `frontends/management/src/index.html`, `frontends/management/src/styles.css`, or any management
JavaScript. Within management files the canonical token file is the only source of raw values.

**Rationale**: decision 45 asks for one role per colour with a 60/30/10 usage balance and no raw
values outside token files, applied here within management files. Using variables directly follows
that rule and makes a palette edit
a one file change. The palette already provides dark text on cream and dark anchor surfaces, so
the six roles cover hierarchy without adding derived tokens.

**Alternatives considered**: adding derived hover or status tokens in a second file (violates one
canonical token file until a later decision); hardcoding a few neutral colours in management
CSS (breaks the single source rule); an inline style block in the page (blocked by `style-src
'self'`).

## R11. Playwright Test is the CI browser suite; agent-browser is an optional agent tool

**Decision**: add only `@playwright/test` as a development dependency in `frontends/management/package.json`,
pinned to an exact version with `frontends/management/package-lock.json` committed, and run Chromium in CI.
The Playwright suite runs against the real Django API, MongoDB replica set, and the local
`serve.mjs` static server, with the real built artifact. It covers sign-in and wrong credentials,
reload restore, access token expiry renewal, two-tab single renewal, sign-out clearing another
tab, role-gated controls, forbidden messages from out-of-scope requests, markup rendered as text,
the CSP header and meta tag, only configured origins requested, and zero third-party requests,
plus the screen create/read/update/delete flows and the palette source checks. CI starts the API
with `TOKEN_ACCESS_LIFETIME_SECONDS=10` (10 seconds) and `AUTH_LOGIN_THROTTLE_RATE=1000/min` and `AUTH_REFRESH_THROTTLE_RATE=1000/min` so expiry can
be exercised
quickly without other tests hitting the throttle; a route-intercepted 429 case checks the UI
renders the API `detail` while the API throttle itself remains covered by pytest from 007.
`agent-browser` is optional for the implementer to inspect and drive the running site from the
shell during implementation and walkthrough; it is not a package dependency, not a CI step, and
does not replace the deterministic Playwright suite.

**Rationale**: Playwright Test gives assertions, retries, traces, reports, and a stable CI
runner; its webServer support can start the API and static preview server for the suite.
Chromium alone is enough for the specified browser-side rules and keeps CI installs small. The
Kyaor asked whether agent-browser makes sense, and its compact snapshots and network tools are
useful for an agent exploring the live UI, but it returns no pass/fail verdict and is not a
regression runner. Keeping it out of the lockfile avoids a second browser automation dependency
in CI.

**Alternatives considered**: agent-browser as the CI runner (no assertions and no test runner);
Playwright across three engines (extra browser downloads for no stated browser matrix);
manual checklist only (contradicts the clarified FR-046 and SC-013); Selenium or Puppeteer (more
setup for the same job).

## R12. Verification layers: source asserts in pytest and a dedicated management CI job

**Decision**: add `backend/tests/test_management_frontend.py` with database-free source asserts: the six
palette variables exist in the canonical token file, management source and built non-token files
contain no raw colour literal, management source contains no banned HTML or script sink, every
export in `frontends/management/src/*.js` and `frontends/management/src/screens/*.js` carries a JSDoc block with
`@param` and `@returns` tags (or `@type` for non-function exports), the built HTML references
only relative assets in contract order, and the built artifact file list matches contract
section 1 with no test files, package files, lockfile, or documentation, and the build, preview
server, and runtime modules all reference the shared `frontends/management/src/origin.js` validator. Add one `management`
job to `.github/workflows/ci.yml` that installs Node 22 and npm dependencies, installs Playwright
Chromium with system dependencies, starts the existing MongoDB replica set pattern, applies
migrations, creates an admin on an isolated database, builds the artifact with the loopback API
origin, and runs the Playwright suite. The existing lint and cafe jobs keep their behavior, the
`tests` job gains an `actions/setup-node@v4` Node 22 step so pytest can run the build, and the
existing pytest job also runs the new source asserts. The browser suite is not mixed into Django pytest
because it needs a live server, browser binaries, and a built artifact.

**Rationale**: source asserts catch forbidden patterns and palette drift cheaply in every
pytest run; browser tests catch behavior. Separating the browser job keeps the Python suite
fast and lets Node dependencies stay out of the Python environment. The repo already has a
precedent for a separate Node job in the `cafe` job.

**Alternatives considered**: running Playwright from pytest (couples Python tests to Node and
browser installs and slows every suite run); no source asserts (banned APIs and raw colours can
slip in despite browser tests); one giant CI job (slower feedback and one failure masks another).

## R13. A local preview server mirrors the deploy headers, and deploy stays host neutral

**Decision**: `serve.mjs` is a tiny Node built-in HTTP server for `dist/` that serves only GET
and HEAD, maps MIME types for HTML, CSS, and JavaScript, rejects path traversal, and sends the
decision 41 Content Security Policy header on every response. Playwright uses it as the frontend
origin; manual quickstart uses it too. `frontends/management/DEPLOY.md` documents the exact build command
with `MANAGEMENT_API_ORIGIN`, the artifact files, the required response header (matching the
generated meta policy plus `frame-ancestors 'none'`), and the cross-origin allowlist note for the
API. No hosting provider account, credential, or public URL is part of this feature. TLS is a
deploy requirement from decision 43 and makes the secure-context browser APIs available.

**Rationale**: a host-neutral static site cannot embed a response header, so the deliverable is
the artifact plus an exact header/configuration instruction and a local server that proves the
artifact works under that header. Node built-ins avoid another dependency. The deploy notes
keep the hosting choice open as decision 43 requires.

**Alternatives considered**: a provider specific configuration file (picks a host early and does
not satisfy FR-043's host-neutral artifact); omitting the header in local preview (browser tests
would not exercise the header policy); serving `dist/` with a Python server (no custom header
without extra code, while Node is already required for tests).

## What this research deliberately does not do

- It does not add a frontend framework, runtime JavaScript package, or bundler.
- It does not change the Django API, permissions, token service, CORS middleware, or any
  backend collection or route.
- It does not retrofit the shop or the 3D scene to the canonical palette.
- It does not create a product catalogue screen or image upload UI.
- It does not add a live hosting provider, account, credential, or public URL.
- It does not add a browser test tool beyond Playwright Test; `agent-browser` stays an optional
  local agent aid outside the repository lockfile and CI.
- It does not implement M6 portfolio polish, which decision 8 defers until M7 is done.
