# Implementation Plan: M7 Management Platform Frontend

**Feature directory**: `008-management-frontend` (feature directory convention, not the git branch) | **Builder model**: `deepseek-v4.1-flash` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/008-management-frontend/spec.md`

**Note**: `setup-plan.sh` copied the plan template into this file on 2026-12-16 and reported
`BRANCH` as `008-management-frontend`. `.specify/extensions.yml` does not exist, so no hooks run
before or after this phase.

## Summary

This is the staff frontend and deploy slice of the M7 milestone. It adds a top-level
`frontends/management/` static site in plain ES2022 modules, built with Node built-ins, that signs in with
the 007 bearer token API, keeps the access token in memory, stores the refresh token in browser
local storage, coordinates one renewal across tabs with Web Locks and BroadcastChannel, and
clears every tab's session on sign out.

The sites and screens are hash-routed: sign in, profile and password, accounts, stores,
employees, shifts, stock with movement, count and history views, waste report, activity feed, and
the read only staff order list. Every screen reads and writes through the existing staff API
with no backend change. A small `permissions.js` map controls which navigation links and write
controls are offered for presentation only, and the API remains the authority for every request.
All API supplied text is rendered through a DOM builder that forbids HTML sinks.

The feature also adds the single canonical palette file at `design-tokens/palette.css` and
applies its six roles to the management stylesheet through CSS variables. The shop and 3D cafe
are not changed. `frontends/management/src/origin.js` is the single shared exact-origin validator imported by
`build.mjs`, `serve.mjs`, and `main.js`. `build.mjs` copies the token file into the artifact,
writes `config.js` from one validated API origin, and writes the meta Content Security Policy
into `index.html`. `serve.mjs` previews the artifact with the full response header policy and
host-neutral `DEPLOY.md` records the required header and build command.

Verification adds a development and CI only Playwright Test suite for the browser-side rules and
a database-free `backend/tests/test_management_frontend.py` source assert module. `agent-browser` may be
used optionally by the implementer to inspect the running site; it is not a package dependency
or CI step.

The technical decisions are numbered R1 to R13 in [research.md](./research.md).

## Technical Context

**Language/Version**: JavaScript (ES2022 modules) in the browser; Node 22 or newer for the build,
preview server, and browser tests. The development machine has Node 26.15.0 and npm 11.21.3.
Python 3.12 remains the only runtime for the Django API and the source asserts. No TypeScript
compiler and no frontend framework are added.

**Primary Dependencies**: the Python dependency set is unchanged. The management package adds
only `@playwright/test`, pinned to an exact version with `frontends/management/package-lock.json`
committed, as a development dependency for the browser test suite. Build and preview use Node
built-ins. `agent-browser` is an optional local implementer aid outside the package and CI.

**Storage**: no server collection, field, index, migration, or route is added. Browser local
storage holds one versioned key, `management.session.v1`, with only the refresh token and a
session epoch. The access token and profile live only in memory. Same-origin tabs share session
state through a BroadcastChannel and serialize renewal through a Web Lock under
`management.refresh.v1`.

**Testing**: the existing pytest suite stays green and gains
`backend/tests/test_management_frontend.py` with source asserts for the canonical token file, the raw
colour rule, banned HTML sinks, JSDoc tags, artifact file list, and relative artifact references. The Playwright
Test Chromium suite in `frontends/management/tests/` runs against the real built artifact, a real Django
server, and a MongoDB replica set through `serve.mjs`. A new `management` CI job runs it on an
isolated database; the existing lint and cafe jobs are unchanged, and the tests job gains a Node
22 setup step so the pytest source asserts can run the build. Tests cover the
session lifecycle, cross-tab renewal and sign out, role and scope presentation, every screen's
real API flow, markup safety, CSP, origin allowlist, and palette/config failure paths.

**Target Platform**: a static site served over TLS from any host, with no server rewrite rule.
CI uses Chrome for Testing on Ubuntu 24.04 through Playwright Chromium. The browser must support
ES2022 modules, Web Locks, BroadcastChannel, and local storage; loopback and HTTPS satisfy the
secure-context requirement. The hosting provider stays open per decision 43.

**Project Type**: static frontend with hash-routed screens plus the existing Django JSON API.

**Performance Goals**: no numeric latency target is specified. Each screen read loads one API
page of at most 20 rows; selector choices load at most one bounded page of 100 records; no
screen loops through unbounded pages; no background refresh timer exists; a simultaneous expiry
in two tabs produces exactly one renewal request; the deployed pages make zero third-party
requests.

**Constraints**: decision 41 bearer tokens, memory access token, local storage refresh token,
one shared renewal across tabs, text-only rendering, no third-party runtime scripts, the CSP
header with meta fallback, and a fixed `img-src 'self'` policy (decision 41's per-deployment
`img-src` input is narrowed because FR-043 allows only own-origin assets and product images are
out of scope); decision 43 independent static site deploy with a configured
absolute API origin and TLS; decision 45 one canonical token file, CSS variables, and no raw
colour values outside token files in management files with shop and 3D untouched; no backend API or permission
change; project time zone UTC for displayed instants, shift input, and report day bounds; every
list paginated; no HTML sinks, inline scripts, inline styles, or inline event handlers.

**Scale/Scope**: eleven hash routes covering eleven screens, one of them a history subroute, six palette
variables, one canonical token file, one static artifact, one development dependency, one new
source assert file, one new browser suite, one new CI job, and zero backend migrations or
routes.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status | Evidence |
|---|---|---|
| 1. Modular monolith, module under `backend/apps/` | PASS | This feature adds no Django app or Python production code. `frontends/management/` is the independent static surface required by decisions 41 and 43, alongside `frontends/3d-cafe/`. No file under `backend/apps/` changes. |
| 1. Domain boundary rule | PASS | The frontend imports no Django module and touches no context model. It only calls existing HTTP routes and never imports another context's internals. |
| 2. Ponytail, no unneeded patterns | PASS | No framework, no bundler, no runtime JavaScript library, no state library, and no new backend route are added. Build and preview use Node built-ins. The single development dependency exists only for the clarified browser test requirement and never ships. |
| 3. Strict SDD | PASS | Spec 008 is written and clarified with three recorded answers. Plan, tasks, analyze, implement, and converge follow in order. |
| 4. Code quality, type hints, tests | PASS | Every export in `frontends/management/src/*.js` and `frontends/management/src/screens/*.js` carries a JSDoc block with `@param` and `@returns` tags (or `@type` for non-function exports), checked by `backend/tests/test_management_frontend.py`. Ruff covers the new Python test; the browser suite covers the screens and client rules. |
| I1 store scoped access | PASS | The frontend never widens or replaces API scoping. Lists and forms use only records the API returns; direct out-of-scope routes still call the API and display its forbidden message. The client permission map is presentation only (R7). |
| I2 pool isolation | PASS | Movement forms offer only `RECEIVED` and `WASTE` for a branch pool and never offer `SOLD` there. The frontend writes one movement or one count per request and sends no transfer operation. |
| I3 one product identity | PASS | No product write screen exists. Stock and order screens display the names and snapshot fields returned by the API without copying or rewriting them. |
| I4 stock is never read then saved | PASS | The frontend never loads stock, edits a number, and saves it. It only submits movement and count requests to the inventory routes and displays the returned stock row. |
| Data layer, engine version match | N/A | No model, migration, Python dependency, or database setting changes. |
| Data layer, ObjectId handling | PASS | Identifiers are treated as opaque strings; malformed ids come back as API 404 or 400 and are displayed as text. No client ObjectId parsing is added. |
| Data layer, query rules | PASS | Every list passes an explicit `page` and keeps the server default of 20. Selectors use one bounded page of 100. No unbounded fetch, `prefetch_related`, or `select_for_update` is introduced. |
| Scheduled endpoint cached | N/A | The schedule cache remains in the workforce context and is untouched; the shifts screen reads the existing cached schedule route. |
| Complexity justification | PASS | The development test dependency, the canonical token copy, hash routing, the cross-tab session protocol, and the presentation permission map are each justified in Complexity Tracking and `research.md`. |

**Post-design re-check**: PASS. `research.md`, `data-model.md`, `contracts/frontend.md`, and
`quickstart.md` keep the backend unchanged, add no runtime dependency or third-party origin,
define the CSP header and meta policy from one validated origin, keep raw colour values in
management files only in the canonical token file, and make every client-side requirement testable. The exact browser test
triggers, role map, and deploy header are recorded in the contract and quickstart.

## Complexity Tracking

| Decision | Why it is not simpler |
|---|---|
| One development dependency, `@playwright/test` | FR-046 and SC-013 require an automated browser suite for rules pytest cannot see, including hidden controls, markup safety, CSP, origin allowlisting, cross-tab renewal, and sign-out clearing other tabs. It is pinned exact, is development and CI only, and never ships in `dist/`. A manual checklist or an assertionless browser CLI cannot gate CI. |
| `design-tokens/palette.css` at the repository root | Decision 45 requires one canonical token file for all frontends. A shared file copied into the management artifact is simpler than duplicating values in stylesheets and lets the later shop and 3D retrofits consume one source. |
| One shared exact-origin validator module, `frontends/management/src/origin.js` | `build.mjs`, `serve.mjs`, and `main.js` must enforce the same exact-origin rule. One plain ES module imported by Node and the browser keeps the rule in one place with no dependency. |
| Hash routing instead of History API routing | A host-neutral static site cannot assume server rewrite rules. Hash routes work from any static path with no hosting configuration and still support reload and browser back and forward. |
| Web Locks plus BroadcastChannel session coordination | The clarified spec requires one renewal request across tabs and immediate sign-out in other tabs, while 007 has no server grace window and rejects persisting the access token. In-memory tokens plus a shared lock and broadcast channel satisfy both rules; a timer, a localStorage flag, or server changes do not. |
| A client presentation permission map | The API has no capability route and backend changes are out of scope, yet FR-011 requires controls for disallowed roles not to be offered. The small map mirrors the known role matrix for display only; the API remains authoritative, and waiting for a 403 to hide a control would violate the spec. |

## Project Structure

### Documentation (this feature)

```text
specs/008-management-frontend/
├── spec.md                  # Feature specification, clarified 2026-12-16
├── plan.md                  # This file
├── research.md              # Phase 0 decisions, R1 to R13
├── data-model.md            # Browser state, presentation map, token roles, existing entities
├── quickstart.md            # Phase 1 end to end validation guide
├── contracts/
│   └── frontend.md          # Artifact, config, CSP, session, route, screen, palette, test contract
├── checklists/
│   └── requirements.md      # Spec quality checklist, all items pass
└── tasks.md                 # Phase 2 output, created by /speckit.tasks
```

### Source Code (repository root)

```text
backend/
├── manage.py                # Existing: Django entry point, moved from src/
├── apps/                    # Existing contexts, moved from src/apps/
├── core/                    # Existing shared code, moved from src/core/
├── mongo_migrations/        # Existing migrations, moved from src/mongo_migrations/
└── tests/
    └── test_management_frontend.py # NEW: database-free source asserts

frontends/
├── 3d-cafe/                 # Existing static Three.js scene, moved from 3d-cafe/
└── management/
    ├── package.json             # NEW: private, Node >=22, scripts, exact Playwright dev pin
    ├── package-lock.json        # NEW: generated by npm install
    ├── build.mjs                # NEW: validate origin, copy modules/token, write config and meta CSP
    ├── serve.mjs                # NEW: static preview server with the full CSP response header
    ├── playwright.config.js     # NEW: build, API and preview webServer setup, Chromium
    ├── DEPLOY.md                # NEW: host-neutral build, header, CORS origin instructions
    ├── src/
    │   ├── index.html           # NEW: shell, meta CSP placeholder, relative asset links
    │   ├── styles.css           # NEW: all layout and component styles using token variables only
    │   ├── origin.js            # NEW: shared exact-origin validator for build, preview, runtime
    │   ├── main.js              # NEW: config validation, boot, session listeners, router start
    │   ├── router.js            # NEW: hash routes, guards, screen mount and cleanup
    │   ├── session.js           # NEW: storage, renewal lock, BroadcastChannel, sign in and out
    │   ├── permissions.js       # NEW: presentation role, nav read flags, and grantable role map
    │   ├── api.js               # NEW: origin URL builder, bearer header, errors, one retry
    │   ├── dom.js               # NEW: safe DOM builder, text-only helpers, form and table primitives
    │   ├── format.js            # NEW: UTC formatting and parsing, exact value display
    │   ├── ui.js                # NEW: header, nav, alert, loading, empty, pager, confirmation
    │   └── screens/
    │       ├── sign-in.js       # NEW
    │       ├── profile.js       # NEW
    │       ├── accounts.js      # NEW
    │       ├── stores.js        # NEW
    │       ├── employees.js     # NEW
    │       ├── shifts.js        # NEW
    │       ├── stock.js         # NEW
    │       ├── stock-history.js # NEW
    │       ├── waste.js         # NEW
    │       ├── activity.js      # NEW
    │       └── orders.js        # NEW
    └── tests/
        ├── helpers.js           # NEW: API seeding and session helpers through Playwright request
        ├── auth.spec.js         # NEW: sign in, restore, expiry renewal, tabs, sign out, throttle UI
        ├── permissions.spec.js  # NEW: role controls, form choices, forbidden responses
        ├── screens.spec.js      # NEW: accounts, stores, employees, shifts flows
        ├── inventory.spec.js    # NEW: stock, history, movement, count, waste, activity flows
        ├── orders.spec.js       # NEW: read only order list and forbidden case
        └── security.spec.js     # NEW: markup text, CSP, origins, storage and token leak checks

design-tokens/
└── palette.css              # NEW: canonical six colour variable file

.github/workflows/
└── ci.yml                   # CHANGED: one management job, Node 22 in the tests job; lint unchanged

.gitignore                   # CHANGED: frontends/management and frontends/3d-cafe ignore paths
```

**Structure Decision**: `frontends/management/` is one self contained folder under `frontends/` next to
`frontends/3d-cafe/`, and the Django project lives under `backend/` in line with decision 46,
because decisions 41 and 43 make the management frontend an independent static deploy. The existing
contexts and test suite move unchanged to `backend/apps/` and `backend/tests/`, with
`backend/tests/test_management_frontend.py` as the new source assert module. No Django app or model
changes. The canonical token file sits in a shared top level `design-tokens/` folder so future
frontends can consume it without copying values into code. Source modules are split by
responsibility: session and API behavior, safe DOM creation, routing, presentation permissions, and
one module per screen. The build copies `src/` and the canonical token stylesheet to `dist/`;
`dist/`, `node_modules/`, Playwright reports, and test results are ignored by git and never
committed.

## Contract and Design Summary

The behavioural source of truth is [contracts/frontend.md](./contracts/frontend.md). It fixes the
artifact files, the `MANAGEMENT_API_ORIGIN` config contract, the exact CSP header and meta
directives, the local storage and cross-tab session protocol, the eleven hash routes, each
screen's labels and API mapping, shared error and pagination behavior, the palette rule, and the
required browser test coverage. [data-model.md](./data-model.md) records the browser state and
presentation map, and confirms no server data model changes.

## Phases

| Phase | Content | Exit |
|---|---|---|
| 1. Setup | `design-tokens/palette.css`, `frontends/management/package.json` and lockfile, `frontends/management/src/index.html`, `build.mjs`, `serve.mjs`, `.gitignore`, CI management job scaffold, canonical token source assert | A valid `MANAGEMENT_API_ORIGIN` builds a self contained `dist/` with the meta CSP, an invalid one fails, the preview server sends the header, and the existing suite still passes |
| 2. Foundational | `styles.css` with palette variables, `dom.js`, `format.js`, `api.js`, `session.js`, `router.js`, `permissions.js`, `ui.js`, `main.js`, test helper scaffolding | The page boots, validates config, renders the shell and sign-in route, and source asserts pass for the modules present with no HTML sinks or raw colour values; full asserts rerun in T044 |
| 3. US1 Authentication and session | Sign in, profile and own password, reload restore, one renewal and retry, cross-tab single renewal, cross-tab sign out, throttle and connection states | The session lifecycle passes in Playwright, tokens never leak, and two tabs coordinate renewal and sign out |
| 4. US2 Role and store presentation | Route guard behavior, nav and control hiding, grantable role and store choices, forbidden message display | Barista and manager surfaces match the role map, and direct out-of-scope requests show the API detail with no data |
| 5. US3 Shifts | Week window, store filter, shift create, edit and delete, validation display | A manager creates, edits, and deletes a shift; a barista reads the schedule with no write controls |
| 6. US4 Accounts, stores, employees | Accounts with filters and forms, stores with filters and forms, employees with filters and forms, confirmations | Each screen completes its real API create, read, update and delete flows where allowed, with role and last-admin refusals shown |
| 7. US5 Stock | Stock list, low stock view, stock history route, movement and count forms, updated row after write | Movement, count, history and low stock work as staff roles, and invalid writes show the API message without changing display |
| 8. US6 Waste report and activity feed | Date range, store and product filters, totals, activity timeline and paging | The range, totals, empty range, validation errors, and mixed timeline match the API |
| 9. US7 Orders | Read only order list with embedded line display and forbidden case | An allowed actor reads the list; a manager or barista sees the API refusal and no order data |
| 10. US8 Palette, deploy, security, verification | CSP header/meta checks, origin and third-party request checks, markup safety flows, palette source rule, `DEPLOY.md`, quickstart results, full Playwright and pytest suite | The full browser suite passes in CI, the deploy guide is complete, shop and 3D are unchanged, and quickstart results are recorded for the converge gate |

## Traceability

| Requirement | Home |
|---|---|
| FR-001, FR-002 | `frontends/management/src/screens/sign-in.js`, `api.js`, `session.js`, `tests/auth.spec.js` |
| FR-003 | `session.js`, `api.js`, `tests/security.spec.js`, `backend/tests/test_management_frontend.py` |
| FR-004 | `session.js`, `main.js`, `tests/auth.spec.js` |
| FR-005 | `api.js`, `session.js`, `tests/auth.spec.js` |
| FR-006 | `session.js`, `tests/auth.spec.js` |
| FR-007 | `session.js`, `ui.js`, `tests/auth.spec.js` |
| FR-008 | `screens/profile.js`, `screens/accounts.js`, `session.js`, `tests/auth.spec.js`, `tests/screens.spec.js` |
| FR-009 | `screens/sign-in.js`, `api.js`, `session.js`, `tests/auth.spec.js` |
| FR-010 | `api.js`, `screens/*.js`, `tests/permissions.spec.js` |
| FR-011, FR-012 | `router.js`, `permissions.js`, `ui.js`, `screens/*.js`, `tests/permissions.spec.js` |
| FR-013, FR-014 | `api.js`, `dom.js`, `ui.js`, `screens/*.js`, `tests/screens.spec.js`, `tests/auth.spec.js` |
| FR-015 | `dom.js`, `screens/*.js`, `tests/security.spec.js`, `backend/tests/test_management_frontend.py` |
| FR-016 | `ui.js`, `screens/*.js`, `tests/screens.spec.js`, `tests/inventory.spec.js` |
| FR-017 | `screens/*.js`, `tests/screens.spec.js`, `tests/inventory.spec.js` |
| FR-018 | `format.js`, `screens/*.js`, `tests/screens.spec.js`, `tests/inventory.spec.js` |
| FR-019 | `screens/profile.js`, `session.js`, `tests/auth.spec.js` |
| FR-020, FR-021, FR-022 | `screens/accounts.js`, `permissions.js`, `tests/screens.spec.js`, `tests/permissions.spec.js` |
| FR-023, FR-024 | `screens/stores.js`, `permissions.js`, `tests/screens.spec.js` |
| FR-025, FR-026 | `screens/employees.js`, `permissions.js`, `tests/screens.spec.js` |
| FR-027, FR-028 | `screens/shifts.js`, `format.js`, `permissions.js`, `tests/screens.spec.js` |
| FR-029, FR-030, FR-031, FR-032, FR-033, FR-034 | `screens/stock.js`, `screens/stock-history.js`, `format.js`, `permissions.js`, `tests/inventory.spec.js`, `tests/permissions.spec.js` |
| FR-035, FR-036, FR-037, FR-038 | `screens/waste.js`, `screens/activity.js`, `format.js`, `tests/inventory.spec.js` |
| FR-039, FR-040 | `screens/orders.js`, `permissions.js`, `tests/orders.spec.js`, `tests/permissions.spec.js` |
| FR-041 | `design-tokens/palette.css`, `build.mjs`, `src/styles.css`, `src/index.html`, `backend/tests/test_management_frontend.py` |
| FR-042 | No edits under `backend/apps/shop` or `frontends/3d-cafe`; `quickstart.md` step 4; build input check in `backend/tests/test_management_frontend.py` |
| FR-043 | `src/origin.js`, `build.mjs`, `serve.mjs`, `DEPLOY.md`, `src/main.js`, `src/index.html`, `tests/security.spec.js` |
| FR-044 | `src/origin.js`, `build.mjs`, `serve.mjs`, `DEPLOY.md`, `tests/security.spec.js` |
| FR-045 | `api.js`, `session.js`, `tests/auth.spec.js`, `tests/security.spec.js` |
| FR-046 | `frontends/management/playwright.config.js`, `frontends/management/tests/**`, `frontends/management/package.json`, `.github/workflows/ci.yml`, `quickstart.md` |
