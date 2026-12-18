# Quickstart: M7 Management Platform Frontend

A runnable proof that the management frontend works end to end. Run every command from the
repository root unless the step says otherwise. This guide validates `contracts/frontend.md`; it
does not repeat the field rules, screen details, or palette token names.

This feature adds no migration and no backend route. The browser suite uses an isolated test
database, so its seeding does not disturb a manual walkthrough database.

## Prerequisites

- Docker and Docker Compose
- `uv` installed
- Node 22 or newer and npm. The development machine has Node 26.15.0 and npm 11.21.3.
- Port 8000 free for the API, port 4173 free for the management static server, port 27017 free
  for MongoDB
- A running MongoDB replica set from Compose

## 1. Install, build, and serve the management site

The package adds only `@playwright/test` as a development dependency and pins it exactly. No
runtime dependency is installed.

```bash
cd frontends/management
npm install
MANAGEMENT_API_ORIGIN=http://127.0.0.1:8000 npm run build
MANAGEMENT_API_ORIGIN=http://127.0.0.1:8000 npm run serve -- --port 4173
```

Expected: `frontends/management/dist/` contains `index.html`, `styles.css`, `palette.css`, `config.js`,
the source modules, and the `screens/` modules. The build exits non zero on an invalid
`MANAGEMENT_API_ORIGIN`. The preview server prints the listening address and serves only `dist/`
with the full Content Security Policy header. Keep this terminal running.

In a second terminal, start MongoDB, migrate, create an admin, populate the sample catalogue
and stores, and start Django with the management origin allowed by CORS:

```bash
docker compose up -d mongo
MONGO_DB=coffeeshop_quickstart uv run python backend/manage.py migrate
MONGO_DB=coffeeshop_quickstart make admin EMAIL=owner@example.com PASSWORD=change-me-now
MONGO_DB=coffeeshop_quickstart uv run python backend/manage.py populate_shop --email owner@example.com
MONGO_DB=coffeeshop_quickstart CORS_ALLOWED_ORIGINS=http://127.0.0.1:4173 \
  TOKEN_ACCESS_LIFETIME_SECONDS=10 AUTH_LOGIN_THROTTLE_RATE=1000/min \
  AUTH_REFRESH_THROTTLE_RATE=1000/min make run-dev
```

Expected: the API is reachable at `http://127.0.0.1:8000/`. `populate_shop` creates the sample
stores and online catalogue. `MONGO_DB=coffeeshop_quickstart` keeps the walkthrough data out of
the default `coffeeshop` database and the `coffeeshop_e2e` suite database, so a fresh database is
expected; if the admin already exists, use its credentials instead.
`TOKEN_ACCESS_LIFETIME_SECONDS=10` makes the renewal check in step 3 observable after 10 seconds,
and the two throttle rates keep the manual walkthrough away from the sign in and renewal limits.
Step 5 uses the same values for its automated API.

## 2. Walk the signed-in flows

Open `http://127.0.0.1:4173/` in a current browser.

1. Sign in as `owner@example.com` with the admin password. Expected: the header shows the user
   summary, the navigation shows admin screens, and the schedule screen opens at `#/shifts`.
2. Open `Profile`, change the first or last name, and save. Expected: `Saved.` and the header
   updates. Change the password, confirm you stay signed in, then sign out and sign in with the
   new password.
3. Create a store on `Stores`, a manager and a barista account on `Accounts`, an employee
   profile for the barista on `Employees`, a shift on `Shifts`, and a branch delivery on `Stock`.
   Use `Record movement` with pool `BRANCH` and type `RECEIVED`, then `Record count` with a
   counted value. Expected: each write shows the updated API data; the shift appears in the
   schedule; the stock history shows both events; the activity feed shows the changes.
4. Record waste with a note on `Stock`, then open `Waste report` and `Activity`. Expected: the
   waste event appears in the range with totals, and the activity feed mixes movement and count
   rows newest first.
5. Open `Orders`. With no placed orders it shows an empty state. If an order exists it shows the
   newest orders with their embedded item lines. A barista or manager has no Orders link and
   opening `#/orders` directly shows the API forbidden message.
6. Sign in as the barista in a second browser or context. Expected: the schedule is readable,
   write controls are absent, employee email is absent, and accounts are not offered.
7. As the manager of a store, try a URL for a stock history id that belongs to another store
   (`#/stock/<other-store-stock-id>/history`). Expected: the API's forbidden message appears
   and no history rows are shown.

## 3. Check session, tabs, and markup safety by hand

1. Sign in in one tab, open the same site in a second tab, sign out in the first tab. Expected:
   the second tab returns to sign in immediately, and no data remains.
2. Inspect local storage in the browser. Expected: only `management.session.v1` with
   `refreshToken` and `epoch`; the access token is not present in local storage or session
   storage and does not appear in the URL, page text, or console.
3. Wait for the 10 second access token lifetime set in step 1 to pass, then perform an action in
   two tabs at once. Expected: one renewal request completes and both tabs continue without a
   sign-out.
4. Create or edit a product, employee, account, store, or stock note so its name contains
   markup characters, for example `<b>Test</b>` and a script-shaped string. Expected: every
   screen shows the characters literally and no element or script runs.

## 4. Check CSP, origins, palette, and deploy configuration

In the browser developer tools:

1. Reload the management page and inspect the response headers. Expected:
   `Content-Security-Policy` is present with `default-src 'none'`, `script-src 'self'`,
   `style-src 'self'`, `connect-src http://127.0.0.1:8000`, `frame-ancestors 'none'`, and the
   other directives from `contracts/frontend.md`. The page's meta CSP contains the nine
   directives that support meta.
2. Open the Network panel and use several screens. Expected: every request is to
   `http://127.0.0.1:4173` or `http://127.0.0.1:8000`; there are no third-party requests and no
   console or CSP violations.
3. Inspect `design-tokens/palette.css`. Expected: it defines the six palette variables and is the
   only management source file with raw colour values; the shop and 3D cafe keep their existing
   colours. Changing a value in that file and rebuilding changes the management screens without
   editing another management file.
4. Confirm the shop and `frontends/3d-cafe` source files were not edited by this feature.

## 5. Run the automated browser suite

The suite uses a separate database and starts its own API and static server through Playwright.
Stop the static server and Django server from step 1 first. Outside CI, `playwright.config.js`
sets `reuseExistingServer: true`, so a running manual server on port 4173 or 8000 is reused and
the suite would read the manual database while `tests/global-setup.js` resets `coffeeshop_e2e`.
Start MongoDB first, then:

```bash
docker compose up -d mongo
MONGO_DB=coffeeshop_e2e uv run python backend/manage.py migrate
MONGO_DB=coffeeshop_e2e uv run python backend/manage.py create_admin \
  --email e2e-admin@example.com --password e2e-password-123
cd frontends/management
npm test
```

Expected: Playwright builds the artifact, starts Django with the E2E environment
(`TOKEN_ACCESS_LIFETIME_SECONDS=10` for a 10 second access token lifetime,
`AUTH_LOGIN_THROTTLE_RATE=1000/min` and `AUTH_REFRESH_THROTTLE_RATE=1000/min`, the management origin in `CORS_ALLOWED_ORIGINS`) and
the static preview server, and the Chromium suite passes. The tests create their own records
through the admin API. A failure report and trace are written under the ignored
`frontends/management/test-results/` or `frontends/management/playwright-report/` directory.

The test command honors `MANAGEMENT_E2E_ADMIN_EMAIL` and `MANAGEMENT_E2E_ADMIN_PASSWORD` when
supplied; the defaults match the admin created above. The suite does not require `agent-browser`.
An implementer may optionally use `agent-browser` locally to inspect the running site, but it is
not a package dependency or a CI step.

## 6. Run the full project verification

```bash
uv run pytest
uv run ruff check .
uv run ruff format --check .
```

Expected: all existing tests pass, including `backend/tests/test_management_frontend.py`, which checks
the token file, management raw colour rule, banned HTML sinks, JSDoc tags, artifact file list,
and relative artifact references. The shop and 3D cafe tests still pass, and no Django migration
was added.
