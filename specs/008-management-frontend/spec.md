# Feature Specification: M7 Management Platform Frontend

**Feature directory**: `008-management-frontend` (feature directory convention, not the git branch)

**Created**: 2026-12-16

**Status**: Draft

**Input**: User description: "M7 management platform frontend from docs/MACRO.md section 6: the staff screens as their own static frontend calling the staff API with bearer tokens from decision 41, using the shared six colour palette from decision 45 through one canonical token file, and the management deploy. Decision 8 puts M7 before M6. The backend auth slice shipped in 007."

## Clarifications

### Session 2026-12-16

- Q: When one tab signs out, should the management frontend immediately clear the session in every other open tab, or should those tabs keep working until their current access token expires? → A: Sign out broadcasts a shared session-ended signal that clears every open tab's tokens, profile, and cached screen data immediately. An already in-flight request may still finish, and the API keeps accepting the old access token until its short lifetime ends (the lifetime comes from the 007 backend `TOKEN_ACCESS_LIFETIME_SECONDS` setting, pinned to 10 seconds in the browser test).
- Q: Does "the management deploy is created in this milestone" mean a host-neutral deploy artifact and configuration in the repository, or an actual live deployment to a named hosting provider? → A: Deliver a host-neutral static artifact with deployment configuration and instructions, verified locally on a static server. No live hosting provider account, credential, or public URL is in scope.
- Q: Should this feature verify its browser-side behavior with a new automated browser test suite, or keep the project's existing pattern of source checks plus one written manual checklist? → A: Add a development and CI browser automation dependency and end-to-end tests for the client-side rules: sign-in and renewal, shared renewal across tabs, sign-out clearing other tabs, role-gated controls, forbidden messages, markup rendered as text, CSP, only configured API origin called, and no third-party requests. Runtime stays dependency-free.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A staff member signs in, keeps the session, and signs out (Priority: P1)

A staff member opens the management site on its own origin, enters their email and password, and lands on the application with their profile, role, and store assignments. They stay signed in across page reloads and through the short access token lifetime (10 seconds in the browser test, from the 007 backend `TOKEN_ACCESS_LIFETIME_SECONDS` setting) without typing credentials again, and they can sign out from any tab.

**Why this priority**: No screen can be used without a working signed-in session. This story consumes the bearer token backend from 007 and proves the session lifecycle end to end.

**Independent Test**: Configure the frontend with the API origin and a listed CORS origin, sign in as a store manager, reload the page or reopen it in a new tab, wait for the access token to expire, call a protected screen, then sign out. Repeat with a wrong password, a revoked refresh token, two open tabs, and a throttled sign-in or renewal attempt.

**Acceptance Scenarios**:

1. **Given** an active staff account with a valid email and password, **When** they submit the sign-in form, **Then** the site opens the application showing their name, email, role, and store assignments.
2. **Given** an unknown email or a wrong password, **When** sign-in is submitted, **Then** the site shows the same refusal message in both cases and does not reveal which failed.
3. **Given** a valid refresh token in browser storage, **When** the page is reloaded or reopened in a new tab, **Then** the site restores the session without asking for credentials.
4. **Given** an access token at or past its lifetime, **When** the user performs a screen action, **Then** the site renews the token once and completes the action without the user signing in again.
5. **Given** a renewal that fails because the refresh token is spent, revoked, expired, or belongs to a deactivated account, **When** the next request is made, **Then** the site clears the local session and shows the sign-in screen with a session-ended notice.
6. **Given** two tabs share one browser session and the access token expires, **When** both tabs make a request at the same moment, **Then** exactly one renewal request presents the refresh token, the new pair is shared with both tabs, and neither tab causes refresh reuse revocation.
7. **Given** a signed-in user, **When** they sign out, **Then** the site sends the refresh token for revocation, clears the local session and cached screen data, returns to sign in, and broadcasts a shared session-ended signal so every other open tab clears its tokens, profile, and cached screen data immediately; an already in-flight request may still finish.
8. **Given** a sign-in or renewal request above the configured limit, **When** the API answers as throttled, **Then** the site shows the API's `detail` message as text, stops automatic retries, and displays no token or account data.
9. **Given** any screen state or error, **When** the page is inspected, **Then** no token appears in the address, page content, error message, or console log.

---

### User Story 2 - Role and store limits shape what every screen offers (Priority: P1)

A signed-in staff member sees only the screens and controls their role and store assignments allow. A barista can read their stores' schedule and stock but is never offered write controls. A manager can write only inside their assigned stores. A request the API refuses shows the API's message instead of pretending to succeed.

**Why this priority**: The management site is role gated and store scoped. Hiding a control is a presentation choice; the API stays the authority. This story makes that boundary explicit before the individual screens add writes.

**Independent Test**: Sign in as a barista and as a manager of one store, compare the navigation and action controls, then invoke the API's refusal cases from the running site (a store B record for the store A manager, and a write action for the barista) and confirm the API's forbidden message is shown with no record data.

**Acceptance Scenarios**:

1. **Given** a barista, **When** the application opens, **Then** read screens for schedule, stock, waste report, activity feed, and employee names are available, and no create, edit, delete, movement, count, or record mutation control is offered.
2. **Given** a manager assigned to store A, **When** they open account, employee, shift, or stock screens, **Then** only store A's records returned by the API are shown, and store B does not appear as a choice in create forms.
3. **Given** a role that may not create or change a record, **When** the corresponding screen is opened, **Then** the create, edit, delete, deactivate, movement, or count controls are absent, and the screen remains readable where the role may read.
4. **Given** a request for a record outside the actor's stores or an action the actor's role does not allow, **When** the API refuses it as forbidden, **Then** the site displays the API's forbidden message as text and exposes no field of the refused record.
5. **Given** an account form, **When** the actor chooses a role or store to assign, **Then** only roles and stores that actor may grant or assign are offered, and the submission is still refused if the API rejects it.
6. **Given** a control that is absent from the interface, **When** a user bypasses the interface and calls the API directly, **Then** the API still refuses the action, because client-side authorization is never treated as security.
7. **Given** a role or store assignment changed by another admin, **When** the signed-in user makes their next API request, **Then** the API's answer decides the result and the site displays the refusal or updated data instead of relying on stale cached permissions.

---

### User Story 3 - Staff run the store schedule and shifts (Priority: P1)

Any signed-in staff member reads the schedule for a store and week, seeing who works, where, and when. A manager, supervisor, regional manager, or admin creates, edits, and deletes shifts for employees in their stores. A barista reads the same schedule with no write controls.

**Why this priority**: The M7 exit criteria name creating, editing, and deleting a shift as a manager and reading the schedule as a barista. This is the first complete write screen on the management frontend.

**Independent Test**: Sign in as a manager of store A, create a shift for an employee of store A, edit its end time, read it as a barista of store A, then delete it. Repeat with overlapping shifts, a cross-midnight shift, a shift longer than 12 hours, and an employee outside the store.

**Acceptance Scenarios**:

1. **Given** a signed-in barista of store A, **When** they open the schedule, **Then** the current week's shifts for store A appear with employee name, store name, start, and end, and no create, edit, or delete control is offered.
2. **Given** a manager of store A, **When** they create a shift for an employee assigned to store A, **Then** the shift is stored and appears in the schedule.
3. **Given** a stored shift in store A, **When** its end time is edited, **Then** the schedule shows the updated time.
4. **Given** a stored shift in store A, **When** the manager deletes it after confirming, **Then** the shift no longer appears in the schedule.
5. **Given** a shift that overlaps another shift for the same employee, crosses midnight, lasts more than 12 hours, or names an employee outside the selected store, **When** the form is submitted, **Then** the API's validation message is shown, the form keeps the entered values, and no shift is stored.
6. **Given** a manager of store A, **When** they view the schedule, **Then** store A's shifts appear and a shift from store B is not shown or editable.
7. **Given** a regional manager or admin, **When** they choose a store, **Then** they can schedule in any store assigned to their scope with the same validation rules.

---

### User Story 4 - Admins and managers run accounts, stores, and employees (Priority: P2)

An admin, regional manager, or manager manages the people and stores they are allowed to reach. They list and filter accounts, create and edit allowed accounts, deactivate or reactivate them, change passwords, and delete an account when their role allows and after confirmation. They list stores, create or rename stores where allowed, and delete a store only as admin. They list employee profiles, add a profile for an existing account, and edit the hire date.

**Why this priority**: The M7 exit criteria name accounts, stores, and employees as screens that read and write through the real staff API. These screens complete the administrative surface before inventory operations.

**Independent Test**: Sign in as an admin, create a store, create a manager account in that store, attach an employee profile with a hire date, change the profile's hire date, deactivate the account, and delete the store. Repeat as a regional manager and a manager to confirm the controls match their role, and as a barista to confirm no access.

**Acceptance Scenarios**:

1. **Given** an admin, **When** they open the accounts screen, **Then** accounts are listed page by page with email, name, role, active state, and store assignments, with role, active, and store filters available, and create, edit, deactivate, password change, and delete controls offered.
2. **Given** a regional manager, **When** they create or edit an account, **Then** only staff roles that the API lets them grant are offered, and an account with an ADMIN or REGIONAL_MANAGER role is never created by this actor.
3. **Given** a manager assigned to store A, **When** they open accounts, **Then** only accounts in their scope as returned by the API appear, and store choices are limited to their stores.
4. **Given** an account that is the last active admin, **When** deactivation, demotion, or deletion is attempted, **Then** the API's refusal message is shown and the account is unchanged.
5. **Given** a store list, **When** the user filters by store name, **Then** only matching stores in the actor's scope appear; create and rename controls are offered only to roles allowed to use them, and delete is offered only to an admin after confirmation.
6. **Given** an employee with no profile, **When** an authorized user adds an employee profile with a hire date, **Then** the profile appears with the linked account's name and hire date.
7. **Given** a barista, **When** they open employees, **Then** employee names and hire dates are shown without the email the API omits, and no write control is offered.
8. **Given** a duplicate email, a weak password, a cross-store target, or an unassignable store in a form, **When** it is submitted, **Then** the API's validation or forbidden message is shown and no partial save appears.

---

### User Story 5 - Staff read stock, record movements, and record counts (Priority: P2)

Staff read stock rows for their stores, page through low stock rows, and open one stock row's history. A manager, supervisor, regional manager, or admin records a delivery, waste with a note, or a shelf count. After a successful write, the displayed stock number and history come from the API response, not a client-side guess.

**Why this priority**: The M7 exit criteria name stock movements and counts as screens that write through the real staff API. The API already owns every stock rule, so this screen exposes those operations without adding new stock logic.

**Independent Test**: Sign in as a manager of store A, record a delivery for an item, record waste with a note, record a shelf count, then read the stock row's history and the activity feed. Repeat as a barista to confirm read access without write controls, and with an invalid waste or overdraw to confirm the API message is shown.

**Acceptance Scenarios**:

1. **Given** a manager of store A, **When** they open stock, **Then** stock rows for store A appear page by page with product name, unit, pool, store, current quantity, last count, and low flag, and store, pool, and product filters are available.
2. **Given** a low stock view, **When** it is opened, **Then** only items below their threshold appear in the API's order with the low flag, and an empty result shows an empty state.
3. **Given** a stock row, **When** its history is opened, **Then** its events appear page by page newest first with kind, type or counted value, quantity when present, actor, instant, and note.
4. **Given** a manager of store A, **When** they record a delivery of a positive quantity, **Then** the API's updated stock row replaces the displayed row and the item becomes visible in the history and activity feed.
5. **Given** a manager of store A, **When** they record waste with a note, **Then** the stock number falls by that quantity and the event shows the recorded note; waste with a blank note is refused with the API's message.
6. **Given** a pool and movement form, **When** the actor selects a pool, **Then** only movement types valid for that pool are offered and a branch pool never offers a sale; a count form carries no direction or quantity.
7. **Given** a movement larger than current stock or an instant earlier than the newest count, **When** it is submitted, **Then** the API's validation message is shown, the form keeps the entry, and no stock number changes.
8. **Given** a barista, **When** they open stock, low stock, stock history, or stock events, **Then** the records are readable and no movement or count control is offered.
9. **Given** a stock row outside the actor's stores, **When** it is requested by address, **Then** the API's forbidden message is shown and no stock or event field is displayed.

---

### User Story 6 - Staff read the waste report and activity feed (Priority: P2)

A staff member chooses a date range and optional store and product filters on the waste report, seeing every waste event and the per-item and grand totals the API returns. They open the activity feed and read the newest stock changes across items in one paged timeline, with deliveries, sales, waste, and counts mixed together.

**Why this priority**: Both reads are named in the M7 exit criteria and make the recorded movements and counts observable across items.

**Independent Test**: Record waste and other changes across two items and two dates, then read the waste report for one day, for both days, and with a store filter, and page through the activity feed. Confirm totals, ordering, empty results, and validation refusals.

**Acceptance Scenarios**:

1. **Given** a waste report with a start and end day, **When** it is read, **Then** every waste event in the inclusive range appears page by page with product, quantity, note, actor, store, and instant, along with per-item totals and the grand total from the API.
2. **Given** a range with no waste, **When** the report is read, **Then** an empty list and a zero grand total appear without an error screen.
3. **Given** a start later than the end or a missing bound, **When** the report is submitted, **Then** the API's validation message is shown and no partial report appears.
4. **Given** a store or product filter, **When** the report or feed is filtered, **Then** only matching rows in the actor's scope appear, and an out-of-scope store shows the API's forbidden message.
5. **Given** the activity feed, **When** it opens, **Then** the newest stock changes appear in one list page by page, newest first, with deliveries, waste, sales, and counts each carrying item, change description, actor name, store, instant, and note.
6. **Given** more changes than one page, **When** the user moves to the next page, **Then** the next records appear in the same order with no repeated or skipped record caused by the interface.
7. **Given** a barista of store A, **When** they read the waste report or activity feed, **Then** store A's rows are shown with no write controls.

---

### User Story 7 - An authorized actor reads the staff order list (Priority: P3)

An admin or regional manager who reaches every store opens the staff order list and sees online orders newest first, page by page, with the reference, status, placed time, total, and each order's embedded item lines.

**Why this priority**: The M7 exit criteria name the staff order list, and it is read only, so it closes the milestone after the write screens are working.

**Independent Test**: Sign in as an admin with placed orders, read the order list and its embedded item lines, page to the next page, then sign in as a store manager and confirm the list is refused with the API's forbidden message.

**Acceptance Scenarios**:

1. **Given** an admin with placed orders, **When** the order list opens, **Then** orders appear newest first page by page with reference, status, placed time, total, and each line's item name, unit, quantity, and unit price.
2. **Given** a store manager who does not reach every store, **When** the order screen is requested, **Then** the API's forbidden message is shown and no order data appears.
3. **Given** the order screen, **When** it is open, **Then** no create, edit, or delete control is offered, because the list is read only.

---

### User Story 8 - The management site deploys on its own origin with the shared palette (Priority: P2)

The management frontend ships as its own static site deployment with the API origin configured per deploy, a Content Security Policy present on responses, and all data rendered as text. Every management screen uses the shared six colour palette from the single canonical token file. The shop and 3D cafe are not changed.

**Why this priority**: The M7 milestone includes the management deploy and makes this the first frontend to add and apply the shared palette under decision 45. Without it the screens exist only on a developer machine.

**Independent Test**: Build and serve the management artifact from a fresh deploy configuration with a listed API origin, sign in, call a protected screen, and inspect response headers, network requests, rendered markup, and colours. Confirm no request leaves the configured origins, the CSP is present, markup-like names render as text, and management markup, styles, scripts, and built non-token files hold no raw colour values.

**Acceptance Scenarios**:

1. **Given** a fresh deploy configuration naming the API origin and the frontend origin, **When** the site is served, **Then** the sign-in screen loads, calls only the configured API origin for JSON, and loads only its own static assets.
2. **Given** the deployed pages, **When** response headers are read, **Then** the Content Security Policy is present, and the page includes the meta fallback for the directives that support it.
3. **Given** a product, employee, account, store, or note name containing markup characters, **When** it is displayed on any screen or error message, **Then** the characters appear literally as text and no script runs.
4. **Given** a management screen, **When** its colours are inspected, **Then** every colour comes from the six shared palette roles through the canonical token file, with no raw colour values in management markup, styles, or scripts.
5. **Given** a palette change in the canonical token file, **When** the management site is rebuilt, then reloaded, **Then** the new palette applies without editing any other management file.
6. **Given** this feature's changes, **When** the shop and 3D cafe files are compared with their prior state, **Then** neither surface was modified for the palette.
7. **Given** the deployed site, **When** the browser console and network panel are inspected during normal use, **Then** there are no third-party requests, no CSP violations, and no tokens in URLs or logged output.

---

### Edge Cases

- The access token expires while a form is being submitted. The site renews once and retries the request once, and a POST is never sent twice.
- Renewal fails because another tab already rotated the refresh token and revoked the family after a reuse race. The site clears the session and returns to sign in.
- Two tabs open and one signs out. Every other open tab clears its session immediately through the shared browser session signal and returns to sign in; an already in-flight request may still finish.
- Browser storage contains a missing, corrupted, or unknown refresh token. The site discards it and shows sign in, not a crash loop.
- The API cannot be reached during a renewal or a screen load. The site shows the fixed connection message `Cannot reach the server. Check your connection and select Retry.` from contract section 3 with a manual `Retry` control and does not loop requests.
- Sign out is requested while the API is unreachable. The site clears local credentials anyway and says server revocation could not be confirmed.
- A user changes their own password from the profile. The returned pair replaces stored credentials and the user stays signed in; other devices lose their sessions on their next request.
- An admin changes another account's password. The admin's own session continues and the target account is forced to sign in next time.
- A user with no store assignments signs in. Screens open with empty states rather than errors.
- A list page is empty or the last page becomes invalid after a delete. The site shows an empty state or returns to a valid page with a message, never a blank crash.
- A form receives field errors from the API. Each field error appears next to its field, the entered values remain, and changing nothing shows no success message.
- A destructive action such as delete account, delete store, or delete shift is clicked. A confirmation naming the record appears before any request is sent.
- A product or employee name contains angle brackets, quotes, or script tags. It renders as literal text in tables, forms, confirmations, and error messages, with no HTML interpretation.
- A role or store assignment changes while the user is signed in. The next API response decides; a forbidden answer is displayed and never bypassed with cached profile data.
- A timestamp or quantity from the API has decimals or a UTC offset. The site displays the API's exact quantity, total, and price values without client-side recalculation and shows the instant unambiguously.
- A user navigates directly to a screen their role cannot read. The screen shows the API's forbidden message and hides its data, rather than rendering stale data or an empty success.

## Requirements *(mandatory)*

### Functional Requirements

**Session and token handling**

- **FR-001**: The site MUST sign in an active staff account against the configured API origin with email and password and open the application using the profile returned by the API.
- **FR-002**: An unknown email and a wrong password MUST show the same refusal message, and the site MUST NOT reveal which failed.
- **FR-003**: The access token MUST be kept only in memory for the page session. The refresh token MUST be kept in browser local storage. Neither token MAY appear in a URL, query string, page content, error message, or log.
- **FR-004**: On a page reload or a new tab with a stored refresh token, the site MUST restore the signed-in session without asking for credentials while the refresh token remains valid.
- **FR-005**: A protected request refused as unauthenticated because the access token expired MUST trigger at most one renewal and one retry of that request. A renewal refused as unauthenticated (401) MUST clear the local session and return to sign in with the session-ended notice `Your session has ended. Sign in again.` from contract section 3, with no retry loop. A renewal refused as throttled (429) MUST keep the stored session, show the API's `detail` message as text, and stop automatic retries. A renewal refused as a 5xx server error or by a network failure MUST keep the stored session, show the fixed message from contract section 3 (`The server could not complete the request. Select Retry to try again.` for 5xx, `Cannot reach the server. Check your connection and select Retry.` for a network failure) with a manual `Retry` control, and stop automatic retries until `Retry` is pressed.
- **FR-006**: All tabs and windows of one browser session MUST coordinate renewal so that only one renewal request presents the refresh token at a time, and every tab adopts the returned pair before retrying.
- **FR-007**: Sign out MUST submit the refresh token to the sign-out route, clear the access token, refresh token, cached profile, and cached screen data, and return to sign in. A successful sign out MUST broadcast a shared session-ended signal so every other open tab clears its tokens, profile, and cached screen data immediately. An already in-flight request may finish, and the API still accepts the old access token until its short lifetime ends (the lifetime comes from the 007 backend `TOKEN_ACCESS_LIFETIME_SECONDS` setting, pinned to 10 seconds in the browser test). If the API cannot be reached, local credentials MUST still be cleared and the user MUST be told revocation was not confirmed.
- **FR-008**: A self-service password change MUST replace stored credentials with the fresh token pair returned by the API and keep the caller signed in. A password change by an admin for another account MUST leave the admin's session unchanged and MUST NOT display token fields for the target.
- **FR-009**: A throttled sign-in or renewal response MUST show the API's `detail` message as text in the alert region, stop automatic retries, and display no token or account data.
- **FR-010**: The site MUST treat the API as the only authority for authentication and authorization. When the API refuses a request, the site MUST show the refusal and MUST NOT fall back to cached or hardcoded data for that request.

**Role and store presentation**

- **FR-011**: Navigation and action controls MUST reflect the signed-in user's role and store assignments from the API profile. A control for an action the role may not perform MUST be absent, while read screens allowed by the role remain usable.
- **FR-012**: Creation and edit forms MUST offer only the roles, stores, accounts, pools, and movement types the actor may use. The API refusal remains final when a form submits a value the actor may not assign.
- **FR-013**: Forbidden, validation, and throttled responses MUST display the API's message in the alert region or beside the affected fields. Validation errors MUST be shown with their fields, existing form values MUST remain, and no success state MAY appear for a refused request.
- **FR-014**: Destructive actions, including deleting a shift, deleting a store, deactivating an account, and deleting an account, MUST ask for confirmation naming the record before sending the request.
- **FR-015**: All data returned by the API, including names, addresses, notes, error details, and profile fields, MUST be rendered as text. The site MUST NOT build HTML from API data and MUST follow the browser safety rules in decision 41 on every screen.
- **FR-016**: Every list MUST use the API's pagination with next and previous navigation, preserve active filters across pages, and show an empty state for an empty result instead of an error.
- **FR-017**: After a successful create, edit, or delete, the screen MUST update from the API response or a fresh read, not from a client-side guess.
- **FR-018**: Quantities, prices, totals, and counts MUST display the values returned by the API without client-side recalculation, and shift, event, and order instants MUST be shown in UTC with an explicit `UTC` label.

**Profile and password**

- **FR-019**: A signed-in staff member MUST be able to view their own profile fields and store assignments, edit the profile fields the API allows, and change their own password through the self-service route.

**Accounts**

- **FR-020**: The accounts screen MUST list the accounts the API returns, page by page, with email, name, role, active state, and store assignments, and provide the role, active, and store filters the API supports.
- **FR-021**: An actor with account write permission MUST be able to create and edit accounts, change allowed fields, change a password, deactivate or reactivate an account, and delete an account only where the actor's role allows, using the real staff API.
- **FR-022**: Account forms MUST offer only roles the actor may grant and stores the actor may assign, and MUST show the API's refusal when a duplicate email, weak password, last-admin rule, role escalation, or out-of-scope store is rejected.

**Stores**

- **FR-023**: The stores screen MUST list the stores the API returns, page by page, with name, address, and postal code, and support name filtering.
- **FR-024**: An actor with store create or change permission MUST be able to create a store and edit its name, address, and postal code. Store deletion MUST be offered only to an admin and only after confirmation.

**Employees**

- **FR-025**: The employees screen MUST list the employee profiles the API returns, page by page, with linked account name, email when the API returns it, and hire date, and support the store filter.
- **FR-026**: An actor with employee write permission MUST be able to create an employee profile from an existing account and hire date and edit the hire date. The screen MUST show only the fields the API returns for the signed-in role.

**Shifts**

- **FR-027**: The schedule screen MUST read shifts for the selected store and week window using the API's schedule query, show employee name, store name, start, and end, and page through results.
- **FR-028**: An actor with shift write permission MUST be able to create, edit, and delete shifts inside the stores they may reach. Overlap, cross-midnight, maximum length, and out-of-store employee refusals MUST be shown from the API and leave stored shifts unchanged.

**Stock and stock events**

- **FR-029**: The stock screen MUST list the stock rows the API returns, page by page, with product name, unit, pool, store, current quantity, last count, and low flag, and provide store, pool, and product filters.
- **FR-030**: The low stock view MUST show the API's low stock rows in the API's order and show an empty state when none exist.
- **FR-031**: An actor with stock record permission MUST be able to record a delivery or waste movement and record a shelf count using the real staff API. A branch pool MUST never offer a sale, and a blank waste note MUST show the API's message and store nothing.
- **FR-032**: A count form MUST carry no movement type and no movement quantity. A movement or count refusal, including insufficient stock or an instant earlier than the newest count, MUST show the API's message, keep the form input, and change no displayed stock number.
- **FR-033**: After a successful movement or count, the displayed stock row MUST update from the API response, and the stock history and activity feed MUST show the change on their next read.
- **FR-034**: A stock row's history screen MUST list its events page by page newest first with kind, type or counted value, quantity where present, actor, instant, and note.

**Waste report and activity feed**

- **FR-035**: The waste report MUST require a start and end UTC date, convert them to inclusive day bounds, support store and product filters, show the waste events page by page with product, quantity, note, actor, store, and instant, and show the per-item totals and grand total the API returns.
- **FR-036**: A waste report with no matching events MUST show an empty list and the API's zero total without an error. An inverted or missing range MUST show the API's validation message.
- **FR-037**: The activity feed MUST show the API's stock changes newest first page by page with deliveries, sales, waste, and counts mixed as the API returns them, and support store and product filters.
- **FR-038**: An out-of-scope store or product filter MUST show the API's refusal message and expose no out-of-scope rows on either read.

**Staff orders**

- **FR-039**: The staff order list MUST be read only and show the orders the API returns newest first page by page, with reference, status, placed time, total, and each embedded line's item name, unit, quantity, and unit price.
- **FR-040**: An actor refused the staff order list MUST see the API's forbidden message and no order data.

**Palette, safety, and deploy**

- **FR-041**: One canonical token file in the repository MUST define the six colour palette from decision 45. The management frontend MUST consume every colour through CSS variables from that source and MUST NOT contain raw colour values in its own markup, styles, or scripts. Changing the palette MUST require edits only to the canonical token file.
- **FR-042**: This feature MUST NOT change the shop or the 3D cafe for the palette.
- **FR-043**: The management frontend MUST be its own static site deploy, separate from the API and the shop, with the API origin supplied by deployment configuration without a code change. This feature MUST deliver a host-neutral static artifact with deployment configuration and instructions, verified on a local static server, without a live hosting provider account or public URL. It MUST call only the configured API origin for JSON and its own origin for static assets, and MUST load no third-party scripts, fonts, analytics, or other network resources.
- **FR-044**: Every deployed management page MUST carry the Content Security Policy from decision 41 as a response header, with the meta fallback for the directives that support it, and the site MUST work under that policy with no inline scripts, inline styles, inline event handlers, `eval`, or `new Function`. This feature fixes `img-src 'self'` instead of decision 41's per-deployment `img-src` input, because FR-043 allows only own-origin static assets, no management screen renders remote images, and product images are out of scope.
- **FR-045**: On protected requests, the access token MUST appear only in the `Authorization` header; sign-in, renewal, and sign-out requests send no bearer token. Every API request MUST NOT rely on cross-origin cookies or other credentials.

**Verification**

- **FR-046**: The feature MUST include an automated browser test suite, run in development and CI, that covers the client-side rules in this specification: sign-in and renewal, shared renewal across tabs, sign-out clearing other tabs, role-gated controls, forbidden messages, markup rendered as text, the Content Security Policy, calls only to the configured API origin, and zero third-party requests. The browser test tooling MUST be a development and CI dependency only and MUST NOT ship in the deployed artifact.

### Key Entities

- **Staff session**: The signed-in browser state, made of an in-memory access token, a browser-stored refresh token, the current profile, and the shared renewal state across tabs.
- **Staff profile**: The signed-in account's identity fields, role, active state, and store assignments, as returned by the API.
- **Account**: A staff login with email, name, role, active state, and store assignments.
- **Store**: One physical shop with name, address, and postal code.
- **Employee**: The employment profile linked to an account, with a hire date.
- **Shift**: One employee's scheduled work in one store with a start and end instant.
- **Stock row**: The quantity and baseline for one item in one pool, with the product label, unit, store, last count, and low flag.
- **Stock event**: One recorded movement or count with actor, instant, quantity or counted value, and note.
- **Waste total**: The per-item and grand totals for waste events in the chosen range.
- **Order**: One staff-visible online order with reference, status, placed time, total, and embedded item lines.
- **Palette token file**: The single repository source for the six shared colour roles, consumed by the management frontend through CSS variables.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A manager signs in from the management origin, creates, edits, and deletes a shift in their store, and a barista signs in and reads that store's schedule with no write controls offered.
- **SC-002**: Every screen named in the M7 exit criteria (accounts, stores, employees, shifts, stock movements, counts, waste report, activity feed, and staff order list) reads and writes through the real staff API, with zero hardcoded or mocked screen data.
- **SC-003**: An out-of-scope record request and a disallowed role write each show the API's forbidden message and expose zero fields of the refused data, including when the interface control is bypassed.
- **SC-004**: Every list screen displays one API page at a time with working next and previous navigation, preserves active filters across pages, and shows an empty state instead of an error for an empty result.
- **SC-005**: A product or employee name containing markup renders as literal text on every screen that shows it, with zero script execution, and the deployed site sends the Content Security Policy header with the meta fallback present.
- **SC-006**: The frontend makes network requests only to the configured API origin and its own static origin, with zero third-party requests.
- **SC-007**: Across normal use, sign-in, renewal, reload, and refusal cases, zero tokens appear in the address, page content, error messages, or console output, and the access token is never written to persistent browser storage.
- **SC-008**: Two tabs renewing the same expiring session produce exactly one renewal request and trigger no refresh reuse revocation; signing out in one tab clears the session in every other open tab immediately, so no other tab can start another protected request with the old session, and an already in-flight request may finish.
- **SC-009**: Changing a colour in the canonical token file updates all management screens without editing any other management file, zero raw colour values exist in management markup, styles, scripts, or built management non-token files apart from the non-colour keywords `transparent` and `currentColor`, and the shop and 3D cafe show no changes from this feature.
- **SC-010**: A fresh management artifact served from a local static server and configured only with `MANAGEMENT_API_ORIGIN` and the API's `CORS_ALLOWED_ORIGINS` entry for the management origin loads the sign-in screen and completes one authenticated screen read with no code changes, with no live provider account required.
- **SC-011**: Wrong email and wrong password show the same message, and a throttled sign-in or renewal attempt shows the API's `detail` message with no token or account data displayed.
- **SC-012**: Every write control a role may not use is absent, and every account, employee, shift, and stock form offers only the roles, stores, accounts, pools, and movement types the API permits.
- **SC-013**: The automated browser test suite runs in CI and passes, covering sign-in and renewal, shared renewal across tabs, sign-out clearing other tabs, role-gated controls, forbidden messages, markup rendered as text, the Content Security Policy, only the configured API origin called, and zero third-party requests, with zero browser test dependencies present in the deployed artifact.

## Assumptions

- The 007 bearer token authentication, refresh rotation, sign-out revocation, password change revocation, per-IP throttling, and CORS allowlist are complete and in force. This feature consumes those endpoints and permission rules without changing them.
- The five staff roles from decision 5 and the store-scoped access invariant from the constitution remain the authority. A role or store change applies on the next API request.
- Decision 41 rules apply to this frontend: access token in memory, refresh token in local storage, one shared renewal across tabs, bearer header only, no tokens in logs or URLs, text only rendering, no third-party scripts, and the Content Security Policy header with meta fallback.
- Decision 43 fixes the deploy shape as an independent static site calling a configured absolute API origin with TLS. The hosting provider stays open, and this feature delivers the static artifact and configuration that any such host can serve. No live provider deployment, account, credential, or public URL is in scope.
- Decision 45 fixes the six colour palette and the single canonical token file. The management frontend adds the token file and applies it. The shop and 3D cafe are not retrofitted in this feature.
- Decision 8's 2026-12-16 amendment puts M7 before M6, so portfolio polish stays out of this feature.
- All staff API operations and permission rules named here already exist after 007 and milestones M0 to M4. No server-side stock, workforce, store, account, catalog, commerce, token, or CORS behavior is changed by this feature.
- The management frontend is a static site with no server-side rendering. All dynamic data comes from the configured API origin.
- Verification includes an automated browser test suite run in development and CI for client-side rules, alongside source-level checks. The browser automation tooling is a development and CI dependency only and never ships in the browser runtime.
- No offline mode, native mobile application, analytics, or service worker is in scope.

## Out of Scope

- M6 portfolio polish: demo data, README rewrite, screenshots, and demo notes, deferred by decision 8 until M7 is done.
- Live hosting provider provisioning, accounts, credentials, provider-specific deploy automation, and a public URL.
- Palette changes to the shop or the 3D cafe, and any redesign of the server-rendered shop.
- Backend authentication, token, permission, CORS, inventory, workforce, identity, store, catalog, or commerce changes, and Django admin changes.
- Product catalog create, edit, and delete screens and product image upload screens. Stock forms may read product choices as needed, but product management is not part of this feature.
- Shop customer accounts and the shop's move to its own static deploy.
- Native mobile applications, offline support, and analytics.
- Any change to the role matrix or store scoping rules.
