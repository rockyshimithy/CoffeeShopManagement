# Data Model: M7 Management Platform Frontend

This feature adds **no server collection, field, migration, or route**. The management frontend
is a static client of the existing staff API. Its data model is the browser-side state it keeps
while signed in, the presentation map that decides which controls appear, and the single
canonical palette file that styles it. Server entities and their validation rules stay exactly as
defined in the 001 to 007 contracts.

## Authored static data

### Palette token file

`design-tokens/palette.css` is the one canonical colour source for all frontends. It defines six
CSS custom properties on `:root`; in management files the raw colour values live only there.

| Custom property | Role |
|---|---|
| `--color-primary` | Primary actions and emphasis |
| `--color-secondary` | Supporting and secondary surfaces |
| `--color-dark-anchor` | Dark anchors, headings on light surfaces, navigation |
| `--color-neutral` | Page and card background |
| `--color-text` | Body text |
| `--color-accent` | Attention, warnings, destructive and low stock emphasis |

Management styles consume only these six variables. The build copies the token file to
`frontends/management/dist/palette.css`; changing the canonical file and rebuilding updates every
management screen.

### Screen routes

| Route | Screen | API reads |
|---|---|---|
| `#/sign-in` | Sign in | `POST /api/auth/login/` |
| `#/profile` | Own profile and password | `GET /api/auth/me/`, `PATCH /api/auth/me/`, `GET /api/stores/` for store names |
| `#/shifts` | Schedule and shift forms | `GET/POST /api/shifts/`, `PATCH/DELETE /api/shifts/<id>/`, `GET /api/stores/`, `GET /api/employees/?store=` |
| `#/stock` | Stock list, low stock, movement and count forms | `GET /api/stock/`, `GET /api/stock/low/`, `POST /api/stock/movements/`, `POST /api/stock/counts/`, `GET /api/stores/`, `GET /api/products/` |
| `#/stock/<stockId>/history` | One stock row's event history | `GET /api/stock/<id>/events/` |
| `#/waste` | Waste report | `GET /api/stock/waste/`, `GET /api/stores/`, `GET /api/products/` |
| `#/activity` | Activity feed | `GET /api/stock/activity/`, `GET /api/stores/`, `GET /api/products/` |
| `#/employees` | Employee profiles | `GET/POST /api/employees/`, `PATCH /api/employees/<id>/`, `GET /api/stores/`, `GET /api/accounts/` for the account choice |
| `#/accounts` | Staff accounts | `GET/POST /api/accounts/`, `PATCH/DELETE /api/accounts/<id>/`, `GET /api/stores/` |
| `#/stores` | Stores | `GET/POST /api/stores/`, `PATCH/DELETE /api/stores/<id>/` |
| `#/orders` | Staff order list | `GET /api/orders/` |

Unknown routes go to `#/sign-in` when signed out and to `#/shifts` when signed in.

### Presentation permission map

`frontends/management/src/permissions.js` holds the role matrix used only to render or omit navigation and
controls and to limit form choices. The server stays the authority for every request.

| Action | ADMIN | REGIONAL_MANAGER | MANAGER | SUPERVISOR | BARISTA |
|---|---|---|---|---|---|
| `profile.read`, `profile.change` | yes | yes | yes | yes | yes |
| `store.read` | yes | yes | yes | yes | yes |
| `store.create`, `store.change` | yes | yes | no | no | no |
| `store.delete` | yes | no | no | no | no |
| `account.read` | yes | yes | yes (own stores, store staff plus self) | no | no |
| `account.create`, `account.change`, `account.deactivate` | yes | yes | yes (own stores, BARISTA and SUPERVISOR only in forms, self allowed) | no | no |
| `account.delete` | yes | no | no | no | no |
| `employee.read` | yes | yes | yes | yes | yes (names only from API) |
| `employee.create`, `employee.change` | yes | yes | yes | no | no |
| `shift.read` | yes | yes | yes | yes | yes |
| `shift.create`, `shift.change`, `shift.delete` | yes | yes | yes | yes | no |
| `stock.read` | yes | yes | yes | yes | yes |
| `stock.record` | yes | yes | yes | yes | no |
| `waste.read`, `activity.read` (navigation only; both follow `stock.read`) | yes | yes | yes | yes | yes |
| `orders.read` (navigation only; API checks every store) | yes | yes | no | no | no |

`waste.read` and `activity.read` gate only the `Waste report` and `Activity` navigation links; the API still enforces store scope on both reads.

Grantable roles for account forms:
- ADMIN may offer all five roles.
- REGIONAL_MANAGER and MANAGER may offer only BARISTA and SUPERVISOR.
- On edit, only changed fields are sent, so an unchanged current role that the actor may not
  grant is not submitted.

Store choices in forms come from the stores the API returns for the actor. Manager forms offer
only own stores. Product choices come from the first bounded page of `/api/products/`, with
`page_size=100`; stores, accounts, and employees choices use the same bounded selector pattern.

## Browser runtime state

### Stored session record

One local storage key, `management.session.v1`, holds JSON with two fields:

| Field | Type | Rule |
|---|---|---|
| `refreshToken` | string | Raw refresh token from sign in, renewal, or self-service password change |
| `epoch` | positive integer | Incremented on every session write; used by tabs to detect that another tab already renewed |

The key holds nothing else. The access token, profile, password, and screen data are never
written to local storage or session storage. Sign out or a failed renewal removes the key.

### In-memory tab session

| Field | Type | Rule |
|---|---|---|
| `accessToken` | string or null | Kept in module memory only; never placed in storage, DOM, URL, console, or error body |
| `expiresIn` | integer or null | From the latest sign in, renewal, or password change response |
| `profile` | object or null | Current account profile fields returned by the API, without token fields |
| `epoch` | integer | Matches the stored session epoch the tab has adopted |
| `route` | string | Current hash route |
| `screenState` | object | Per-screen filters, page number, loaded rows, totals, and form state; discarded on sign out |

### BroadcastChannel messages

All tabs on the same origin share the channel `management.session.v1`. Messages carry no
persistent effect and are never logged.

| Message type | Fields | Effect |
|---|---|---|
| `session` | `epoch`, `accessToken`, `expiresIn`, `refreshToken`, `profile` | Other tabs adopt the latest in-memory access token, profile, and epoch, and update the stored refresh token |
| `signed-out` | `epoch` | Other tabs clear memory and stored session, discard screen state, and route to sign in |

### Renewal lock and state transitions

The Web Lock name is `management.refresh.v1`. A tab holds it only while checking and, if needed,
renewing.

State transitions:
1. **Signed out** to **signed in**: login succeeds, store `{refreshToken, epoch: 1}`, keep access
   token and profile in memory, broadcast `session`, route to `#/shifts`.
2. **Signed in** to **renewed**: a protected request gets 401. Under the lock, if the tab already
   adopted a newer access token than the failed one, retry with it. Otherwise refresh with the
   stored token, increment epoch, store the new refresh token, keep the new access token in
   memory, broadcast `session`, and retry the request once.
3. **Signed in** to **renewal failed**: a 401 from renewal, a missing token, or an invalid stored
   token removes the stored key, clears memory, broadcasts `signed-out`, and routes to
   `#/sign-in` with a session-ended notice. A 429 keeps the stored session, shows the API
   `detail` as text, and stops automatic retries. A 5xx response or network failure keeps the
   stored session, shows the fixed server or connection message from contract section 3 with a
   manual `Retry` control, and stops automatic retries until `Retry` is pressed.
4. **Signed in** to **signed out**: logout sends the refresh token to the API, removes the
   stored key, clears memory and screen state, broadcasts `signed-out`, and routes to sign in.
   An unreachable API still clears local state and tells the user revocation was not confirmed.
5. **Password changed**: the `PATCH /api/auth/me/` or self-targeted account response carries a
   fresh pair; the tab stores the new refresh token, increments epoch, adopts the new access
   token in memory, broadcasts `session`, and stays signed in.
6. **Tab restore**: a reload or new tab with a stored key takes the lock, renews, adopts a
   broadcast result if another tab already renewed, and fetches `/api/auth/me/` if a profile is
   not already present.

## Existing server entities consumed

The frontend reads and writes the same objects as the existing contracts. It does not store
copies server-side and does not copy API data into persistent browser storage.

| Entity | Fields shown or submitted | Source contract |
|---|---|---|
| Profile/Account | `id`, `email`, `first_name`, `last_name`, `role`, `store_ids`, `is_active`, `date_joined` | 001, 007 |
| Store | `id`, `name`, `address`, `postal_code` | 001 |
| Employee | `id`, `user_id`, `user_name`, `user_email` when present, `hire_date` | 001 |
| Shift | `id`, `employee_id`, `employee_name`, `store_id`, `store_name`, `starts_at`, `ends_at` | 002 |
| Product | `id`, `name`, `unit`, `price`, `low_stock_threshold`, `sellable`, `image`, `description` (read only here) | 003 |
| Stock | `id`, `product_id`, `product_name`, `unit`, `pool`, `store_id`, `store_name`, `current_stock`, `last_count`, `last_event_at`, `is_low` | 003 |
| StockEvent | `id`, `stock_id`, `product_id`, `pool`, `store_id`, `kind`, `type`, `quantity`, `counted`, `by_id`, `by_name`, `at`, `note`, plus `product_name`, `unit`, `store_name` on read routes | 003, 004 |
| WasteTotal | `product_id`, `product_name`, `unit`, `total`, `events` | 004 |
| Order | `reference`, `status`, `placed_at`, `total`, `items[]` | 005 |
| OrderItem | `product_id`, `name`, `unit`, `quantity`, `unit_price` | 005 |

Validation rules are the API's: every list is paged with 20 per page by default, quantities and
totals are decimal strings, prices have two decimal places, instants are ISO 8601 with `Z`, and
errors are field maps or a `detail` string. The frontend displays those values and messages
without recalculating or reformatting them into different numeric values.

## What is deliberately not stored

- No access token in persistent storage, cookies, URLs, DOM, logs, or error text.
- No profile, password, filtered screen rows, or cached API response in persistent storage.
- No new server collection, migration, field, index, or route.
- No raw colour values outside token files in management files.
- No browser test dependency in the deployed artifact.
