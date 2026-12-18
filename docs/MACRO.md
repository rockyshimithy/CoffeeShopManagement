# CoffeeShopManagement: Macro Concept

Version: 0.9 | Created: 2026-11-20 | Updated: 2026-12-17 | Owner: Kyaor

This document is the project wide view. It is deliberately not a feature spec. Feature
specs live in `specs/NNN-slug/` and follow the chain required by
`.specify/memory/constitution.md` (Spec, Plan, Tasks, Code).

## 1. Purpose

A portfolio project first, with the option to grow into a system a real coffee shop chain
could operate. That ordering has a cost worth naming: a portfolio rewards visible surfaces
and a clean story, while an operable system rewards data integrity, audit trails, and
failure handling. Where the two pull apart, take the honest choice and record the
limitation in section 7 instead of hiding it.

## 2. The three surfaces

| Surface | Who uses it | What it does |
|---|---|---|
| Management platform | Managers, regional managers, supervisors, baristas, platform admin | Store operations: employees, shifts, inventory. Role gated. |
| Shop | Customers, and staff browsing | Fake ecommerce: browse, search, item page, cart, fake checkout. |
| 3D cafe | Visitors | Three.js walkable coffee trailer: an exterior wall with a service window, the counter interior behind it, an animated espresso machine, and a Services board. Sells the brand, routes the visitor to the shop's home, and demonstrates the Three.js work. Reads nothing from the API. |

One backend serves the management platform and the shop; the 3D scene is a static site that
deploys on its own from this repository. A split
into separate repositories happens only when deployment forces it.

## 3. Bounded contexts

A context is one Django app under `backend/apps/`. The constitution forbids direct model
imports between contexts, so each one exposes service functions and its own API routes.

| Context | Status | Owns |
|---|---|---|
| `identity` | exists | `User` and `Employee`, authentication, role matrix, permission helpers |
| `stores` | exists | `Store`: name, address, postal code |
| `workforce` | exists | `Shift`: who works where and when |
| `catalog` | exists | `Product`: name, description, price, unit, `low_stock_threshold`. `sellable` arrives in M4 |
| `inventory` | exists | `Stock` and `StockEvent`: how much of an item sits in one pool, and every change |
| `commerce` | proposed | `Order` with embedded `OrderItem`. Fake checkout, no payment provider |

`identity` owns both `User` and `Employee` because they describe the same person and are
created together. `workforce` owns only shifts, since that is a separate question about the
person.

### Data shapes

Collections, not tables. Every document carries an ObjectId `_id`.

```
Product     name, description, price (nullable), sellable, unit, image
Store       name, address, postal_code
Shift       employee_id, store_id, starts_at, ends_at
Order       reference, status, placed_at, total, items[]  (OrderItem embedded)
OrderItem   product_id, name, unit, quantity, unit_price (snapshot)

User        email, password_hash, role, is_active, store_ids[]
Employee    user_id, hire_date

Stock       product_id, pool_type (BRANCH | ONLINE), store_id (null when ONLINE),
            current_stock, last_count, last_count_at, last_event_at
StockEvent  stock_id, product_id, pool_type, store_id,
            kind (MOVEMENT | COUNT),
            type (RECEIVED | SOLD | WASTE, null when kind is COUNT),
            quantity (null when kind is COUNT),
            counted (null when kind is MOVEMENT),
            by, at, note
```

There is no `Store.manager` field. Manager access comes from `role` plus `store_ids`, so
one source of truth decides who sees what.

`unit` is a display label only (`pcs`, `L`, `kg`). No conversion logic ever goes in.

| Product | `sellable` | Price | Stocked at a store |
|---|---|---|---|
| Coffee bag XYZ | yes | 12.50 | yes, sold at the counter and ground for drinks |
| Milk | no | none | yes, in litres |
| Pastry | yes | 3.20 | yes |

Milk is not a second model. It is an item that is never sold, which is why it carries no
price.

### How stock is read

`quantity` is always positive, and the sign comes from the type: `RECEIVED` adds, `SOLD`
and `WASTE` subtract. A `COUNT` has no sign at all, because a count is an observation
rather than a direction. Applying a count resets the baseline:

```
current_stock = last count + every movement after that count
```

The difference between the newest count and the number the movements predicted is the
unexplained loss, and it falls out of the two without inventing a `SHRINKAGE` type.

## 4. Settled decisions

| # | Decision | Date | Reason |
|---|---|---|---|
| 1 | One repository. Backend plus frontend folders, split only when deployment forces it. | 2026-11-20 | One place with business logic, one API to version. |
| 2 | The 3D scene is a static frontend. It reads nothing from the API. Its job is brand atmosphere, navigation, and showing the Three.js work. | 2026-11-20 | No integration surface means no backend work and nothing for M5 to break. |
| 3 | Custom `User` model with a `role` field, used for login and authorization. | 2026-11-20 | Every rule in every surface depends on it. Django makes this migration painful later, and there is no data to migrate now. |
| 4 | `Store` is the scoping unit. Queries filter by the actor's store assignments, which are many. | 2026-11-23 | One person can work at several stores, so a single field cannot express access. |
| 5 | Roles: `ADMIN`, `REGIONAL_MANAGER`, `MANAGER`, `SUPERVISOR`, `BARISTA`. Authorization is a role field plus one permission helper module. No Django groups. | 2026-11-24 | Store scoping forces object level checks anyway, so groups would add a second source of truth and remove no work. Matches the Ponytail principle. |
| 6 | One shared `Product` for identity, description, and price. Stock is separate and lives in pools. Pools never affect each other. | 2026-11-20, amended 2026-11-26 | A sale online changes only the online pool. The isolation becomes structural rather than a rule to remember. |
| 7 | Fake checkout creates a real `Order` document with embedded `OrderItem` records. | 2026-11-23 | An order line has no life outside its order, so embedding costs nothing. |
| 8 | Delivery order: workforce, inventory, inventory insight, shop, 3D, management platform frontend, polish. Amended 2026-12-16: M7 management frontend ships before M6 portfolio polish. | 2026-11-23, amended 2026-12-16 | Domain complexity first, presentation last, and the 3D scene cannot break the backend. Amended: the management frontend completes the product surface before portfolio polish. |
| 9 | Spec-kit is the only spec workflow that produces files. Leanspec is allowed as a thinking format only, with no artifact output. | 2026-11-20 | The constitution names `.specify/` as the home of the approved chain. Two systems writing artifacts means two sources of truth. |
| 10 | Shopping is anonymous. The cart lives in the browser session. The `CUSTOMER` role and a real checkout are deferred. | 2026-11-20 | Fewer moving parts in M4. The `CUSTOMER` role stays out of the list. |
| 11 | Price lives on the item and is identical online and in store. | 2026-11-20 | One price per item, no price lists per channel. |
| 12 | No stock transfers between pools, ever. | 2026-11-20 | Isolation is the model, not a feature to add later. |
| 13 | `inventory` is its own context. | 2026-11-20 | Both `catalog` and `commerce` read stock, so a separate app avoids a cycle. |
| 14 | `Product.unit` is a display label only. No unit conversion logic. | 2026-11-20 | A stock list that says `2.5 L` is readable. A conversion engine is not needed. |
| 15 | No point of sale in scope. Store stock moves only through recorded movements and counts. Sales exist only in the shop and change only the online pool. | 2026-11-23, amended 2026-11-26 | Removes a whole subsystem and makes pool isolation consistent. Amended: the online only sale rule is a milestone policy, not a structural one. A branch pool may accept sold movements once a point of sale exists. |
| 16 | No recipe based depletion. Selling a drink does not subtract milk. | 2026-11-20 | Nothing in scope sells a drink, so the rule would be dead code. |
| 17 | MongoDB through `django-mongodb-backend`, with `ObjectIdAutoField` on every model. | 2026-11-23 | Documents fit stock history, and the backend keeps Django auth, admin, and the ORM. |
| 18 | `Stock` holds `current_stock` and `last_count`. `StockEvent` holds every movement and count in its own collection. | 2026-11-23, amended 2026-11-26 | M3 needs events across items, which embedded arrays cannot serve without scanning every document. Amended: `Stock` also holds `last_count_at`, because refusing a movement that predates the newest count needs that instant, and deriving it would cost an extra indexed read on the hottest write path. |
| 19 | Stock changes only through `inventory` service functions, inside a transaction, never by loading a value, editing it in Python, and saving it. Staff writes enter through `_record`; the shop enters through `apply_online_sale`. Both use one private per-line write helper, so the number and the event stay in one place. | 2026-11-23, amended 2026-11-27 | The number and the events are two writes, so that one helper is the only thing keeping them in agreement. The shop path has no staff actor, so it needs its own entry point, not a second implementation. |
| 20 | Related data on list endpoints loads by manual batch after pagination. Index on `(store_id, starts_at)`. The schedule is cached. An endpoint that must order by a related field may join instead, because a page cannot be re-sorted after pagination. | 2026-11-23, amended 2026-11-26 | `prefetch_related()` is unsupported on this backend, so the per row query has to be prevented by hand. A sort on a joined field cannot use an index, so it is only allowed where the window and the store assignments bound the working set. |
| 29 | The shop sells packaged goods only. No prepared drinks in M4, and no recipe based depletion. | 2026-11-27 | Decision 16 already forbids recipe depletion, and a drink sold without one would contradict the stock numbers a visitor can see. A drink can return later as a stocked product with its own online row, without changing the order model. |
| 30 | The site is server-rendered. Django templates render the pages, plain JavaScript enhances them, no SPA framework is used, and the shop screens call the same origin JSON API. Reference: philsebastian.com, a custom Shopify Liquid theme with jQuery, Swiper, and a theme cart, and no router. | 2026-11-27 | Four transactional screens do not repay a framework toolchain, the reference site is built this way, server rendering keeps content pages indexable, and same origin removes CORS and credential handling. A framework becomes reasonable only if the site grows an app-like shell. |
| 21 | Transactions use `django_mongodb_backend.transaction.atomic`, never `django.db.transaction`. | 2026-11-23 | Django's transaction API is a documented no-op here, so the idiomatic import fails silently. |
| 22 | `User` and `Employee` are two collections. A customer is a `User` with no `Employee` document. | 2026-11-23 | Keeps the door open for the `CUSTOMER` role without null employment fields. |
| 23 | A person can work at several stores. Access comes from `role` plus `store_ids`. `Store.manager` is dropped. | 2026-11-23 | Two sources of truth for "who runs this store" would disagree eventually. |
| 24 | Every role sees the full schedule of their own stores. Shift visibility is not cross store. | 2026-11-23 | Keeps the scoped access invariant absolute instead of carving an exception into it. |
| 25 | A count is a `StockEvent` with `kind = COUNT` and a `counted` number. No `SURPLUS` or `SHRINKAGE` types, and no signed quantities. | 2026-11-23 | A count is absolute and has no direction, so it does not belong in the movement array. |
| 26 | MANAGER and SUPERVISOR may schedule shifts inside their own stores. REGIONAL_MANAGER may schedule shifts in any store. | 2026-11-24 | The people who run a store's day are the right ones to fill its schedule. |
| 27 | `REGIONAL_MANAGER` sees every store through store assignments, not through a second filter exemption. Creating a store adds it to every regional manager, and creating a regional manager adds every existing store to them. | 2026-11-24 | Keeps invariant I1 absolute and keeps the permission helper at one rule. A region is data, not code. |
| 28 | A regional manager may create a store and rename an existing store, but may not delete one. Creating ADMIN and REGIONAL_MANAGER accounts stays with ADMIN. | 2026-11-24 | The region owns store setup and its own naming. Closing a store is a platform decision. |
| 31 | The Shop reads through its own public code, not the staff API. Public views live in `shop`, each setting `AllowAny` and an empty `authentication_classes`, and public JSON sits under `/api/public/`. Reads go through service functions, so `shop` never imports `catalog.views`, `catalog.serializers`, or `catalog.filters`. Staff viewsets are never subclassed for public use. | 2026-11-27 | The staff scoping helpers take an actor and the public path has none. The anonymous payload must hide `low_stock_threshold`, search with one `q` parameter, and filter `sellable`. Subclassing would inherit `create`, `update`, and `destroy` on an anonymous URL, and the Domain Boundary Rule forbids the import direction it needs. |
| 32 | M4 adds two apps. `commerce` is the context: `Order` with embedded `OrderItem`, and the checkout service. `shop` is the Shop surface: pages, templates, static, and the public JSON. `shop` calls `commerce.services.create_order`, so surfaces and contexts stay separate. | 2026-11-27 | MACRO section 2 already separates surfaces from contexts, and M4 adds one of each. One app per surface keeps `commerce` a context instead of a context plus a web layer, and keeps the deferred content pages of M6 out of the commerce app. |
| 33 | Checkout is all or nothing in one Mongo transaction owned by `commerce.services.create_order`. A line without enough online stock aborts the whole order: no order document, no stock change, no events. `inventory.services.apply_online_sale` writes the sale lines inside that caller owned transaction, and the sale events carry the fixed `SHOP_EVENT_ACTOR_ID` with `by_name` set to `Online shop`. | 2026-11-27 | A half sold order is worse than a failed checkout, and the transaction, retry, and 409 conflict primitives already exist. A fixed system id keeps `StockEvent.by_id` non null with no migration, and M3 reports group by product and stock row, never by actor. |
| 34 | The cart is a list of `{product_id, quantity}` pairs in `localStorage` under one versioned key, with no price and no name stored. Quantity is an integer from 1 to 99 per line, at most 20 lines, and no duplicate product ids. The cart page reads prices and the per-line maximum with one `GET /api/public/cart/?ids=...` call, capped at 20 ids and answered with `Cache-Control: no-store`. The item page and the cart show the online quantity as the per-line maximum when it is below 99, and checkout re-prices and re-checks stock inside the transaction. A product is sold only when `sellable=True` and `price is not None`, and `catalog` refuses `sellable=True` with a null price. A line whose item is gone, sold out, or above current stock is marked and blocks checkout with a visible message: nothing is auto-removed or auto-reduced, and the request still answers 409 on a race. | 2026-11-27 | A server cart would put visitor state in a session document, create a CSRF path on an anonymous order POST because DRF skips CSRF for anonymous callers, and expire silently after 8 hours. One batched read keeps the cart to two queries instead of twenty requests. Showing the online number on the item page caps the choice before it is made, which is honest, where clamping later changes the visitor's quantity silently. Server re-pricing means a tampered cart cannot change what is charged. |
| 35 | An order line holds its own copy of the item name, unit, and price at the time of the sale, so the order page reads only the order. The order has a random 12 character reference with a unique index, a single `PLACED` status, a stored `Decimal(12,2)` total, integer line quantities, and `placed_at`. Checkout answers 201 with the reference, the total, and `placed_at`; a malformed cart answers 400 and a stock race answers 409. A read only staff order list lives at `/api/orders/`, newest first, gated by `reaches_every_store` because an online order belongs to no store. The confirmation page shows the reference, the items, and the total, with no lookup form and no email. A double click can place two orders; the client disables the button, and an idempotency key is deferred. | 2026-11-27 | An order records the past, so the name belongs in it for the same reason as the price, and the page then needs no catalog read or missing item branch. A random reference is the only access control on a public page, and an ObjectId can be walked. `reaches_every_store` already answers the no store question for the online pool, so no role comparison leaks into the new code. |
| 36 | Shop search uses one `q` parameter over name and description with `icontains`, capped at 100 characters, and answers 400 above the cap. Results are alphabetical by name with `id` as the tiebreaker, paged through the shared pager, and an empty result is 200 with an empty list. The grid shows only `In stock` or `Sold out`; the item page and the cart show the online number only when it is below 99. `sellable` defaults to `False`. An item that is not sellable or has no price answers 404 on its direct address; a sold out item answers 200 with the add control disabled. A missing online stock row counts as zero, and the public list serializer returns the full description. | 2026-11-27 | `icontains` is already the staff filter's behaviour, so one search rule covers both surfaces and no index setup is needed at this catalog size. Hiding an item in search while serving it at a guessable ObjectId is not hiding. Sold out is information the visitor needs, not a secret. A missing stock row read as in stock would let a checkout fail on an item that never had stock. |
| 37 | `catalog.Product` gains `image`, a blank-allowed string holding either a path relative to static, such as `shop/img/coffee-bag.jpg`, or an absolute `http(s)` URL. Templates render a relative value with `{% static %}` and use an absolute value as-is, so changing `STATIC_URL` or moving to a CDN needs no data migration. A bundled placeholder covers a blank value, and the alt text is the item name. Uploaded files and their storage stay with open decision 4. | 2026-11-27 | Committed app static needs no dependency, no media settings, and no install approval, and it keeps the deployment question in the decision that already owns it. The relative form keeps the static prefix in one setting. |
| 38 | The shop is tested with pytest and the Django test client. Every server rule is asserted there: the public reads, the search and availability rules, the cart endpoint, the `sellable` price rule, both checkout outcomes, the order page, and the staff order list. Two order tests carry the weight: a deterministic all or nothing case that asserts no order, no stock change, and no event after a failed line, and one concurrent double checkout using the `threading.Barrier` pattern from `backend/tests/test_stock_concurrency.py`. The JavaScript surface is checked with one written manual checklist. CI runs ruff and pytest, with a `mongo:8.0` service and a replica set init step, as the first task of M4. | 2026-11-27 | Every recorded rule is server side, so the test client can assert it, and a browser test tool would be a new dependency for four interactions. The suite will pass five minutes, so a check on push is the only reliable gate, and the anonymous surface makes a leaked field a real incident rather than a style issue. |
| 39 | The 3D scene is its own static site. Source lives in `frontends/3d-cafe/src/`, `three` is pinned to an exact version, and `esbuild` is the only build dependency. The deploy artifact is `frontends/3d-cafe/dist/`, never served by the backend and never loading a CDN at run time. The scene's only outbound link is the shop's Home at an absolute URL held in `config.js`, which is committed with a localhost default and rewritten at deploy from `SHOP_URL`. The shop does not link back to the scene in M5. | 2026-12-09 | Isolation at deploy time was the requirement, so the artifact must be complete on its own; a CDN would make the deploy depend on a third party at request time, and vendoring the library would commit about 2 MB of unminified source that goes stale every 7 to 11 weeks. |
| 40 | The scene reads nothing from the API and holds no product data. The room is a trailer: exterior wall, service window, and the counter interior behind it, with the espresso machine visible through the window. The Services board is a 3D object on the exterior wall beside the window, opened by click or tap into an HTML panel whose five service names are authored in the scene's source; descriptions and icons are a later content change. Secondary objects carry hover labels only. The scene is verified by three source asserts in `backend/tests/test_cafe_scene.py` plus one written manual walkthrough, following decision 38's precedent. A browser test tool is deferred until the management front ships or a client side rule cannot be verified from the server. | 2026-12-09 | Authored text removes a second source of truth that would drift from the catalogue, and an HTML panel keeps the one thing the visitor must read legible on a phone. |
| 41 | The split frontends authenticate to the JSON API with bearer tokens: short lived access token in memory, rotating refresh token in `localStorage` with reuse detection and a bounded absolute lifetime, logout revokes the refresh token, tokens travel only in the `Authorization` header and are never logged. Django admin keeps Django session auth. CORS uses an explicit origin allowlist with no credentials. Every frontend serves a Content Security Policy (`default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `img-src` and `connect-src` from per deployment config, `font-src 'self'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`, `object-src 'none'`) as a response header, with the meta tag as fallback for the nine directives that support it. Frontend code never builds HTML from data (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function` banned) and loads no third party scripts. | 2026-12-14 | A token needs nothing from the hosting platform, keeps the four deploys independent, and covers the shop's future accounts with the same mechanism. Rotation, reuse detection, a bounded lifetime, CSP, and text only rendering are the compensating controls for storing a refresh token where script can reach it. |
| 42 | Cold start posture: the API may sleep when idle, and the first request after idle waits about a minute. A scheduled pinger keeps the API warm during configured business hours. Outside those hours the idle wake delay is accepted as a known limitation, and a delayed or failed pinger falls back to the same accepted delay. Pinger window, interval, and timezone are deployment configuration. | 2026-12-14 | An always awake host is not available at $0 with no card today (open decision 6). A business hours window keeps awake time to roughly a third of a monthly allowance while covering the hours a visitor is most likely to look. Any pinger failure degrades to the accepted delay instead of breaking a surface. |
| 43 | Deployment shape is one repository with four independent deploys that name no hosting provider: the 3D scene, the shop frontend, and the management frontend are static file sites, and one Django service serves the JSON API and Django admin. Frontends call the API at a configured absolute origin, and TLS is required on every deploy. | 2026-12-14 | Independent surface deploys were chosen, and keeping every piece to a capability any host can satisfy leaves the platform choice open. |
| 44 | Uploaded product images are stored in the existing MongoDB cluster and served by the API at a stable URL that `Product.image` stores as an absolute URL. Allowed types are PNG, JPEG, and WebP; SVG is refused; file size is capped; the real file type is checked by content; responses carry the stored content type and `X-Content-Type-Options: nosniff`. Object storage is deferred to open decision 7. | 2026-12-14 | Storing images in the database needs no account, credential, or dependency and works on any host; the demo catalogue fits the 512 MB cluster, and object storage is recorded for when the catalogue grows. |
| 45 | All frontends share one six color palette: peach pink #F5B7A6 primary, light moss #A9B88C secondary, deep moss #3F4A32 dark anchor, cream #FBF6EE neutral, coffee brown #3A2A20 text, terracotta #C96F4A accent. The palette lives in one canonical token file in the repo. Frontends consume it through CSS variables, with one generated JS module for the 3D scene, and no raw hex values appear outside token files. A palette change edits only that file. The management frontend adds and applies the tokens first; the shop and 3D scene are not retrofitted in that feature. | 2026-12-16 | One role per color and a 60/30/10 usage ratio keep contrast and hierarchy consistent. A single canonical file lets the palette change without editing every surface. |
| 46 | Repository layout: the Django project lives in `backend/` (`manage.py`, `apps/`, `core/`, `mongo_migrations/`, `tests/`) and the static frontends live in `frontends/` (`frontends/3d-cafe/`, `frontends/management/`). `design-tokens/`, `docs/`, `specs/`, and root tooling stay at the repository root. Frozen specs 001 to 007 keep their original paths as historical records. | 2026-12-17 | The management frontend made the top level crowded. One backend folder and one frontends folder make the boundary obvious and leave room for `frontends/shop/` later without renaming anything. |

## 5. Invariants

These four are promoted to `.specify/memory/constitution.md` as of 2026-11-23, under
`## Domain Invariants`. Change them there, not here.

1. Store scoped access: every endpoint that reads or writes store data filters by the
   actor's store assignments. `ADMIN` is the only bypass.
2. Pool isolation: one operation changes stock in at most one pool, and no transfer
   operation exists.
3. One product identity: a product exists once in the catalog, and stock references
   that document. Stock never copies the product's name or price. Order lines do copy the
   price, because an order records the past.
4. Stock is never read, edited in Python, and saved. Every change goes through the single
   write function, inside a transaction.

## 6. Milestones

Each milestone becomes one or more spec-kit features. A milestone is done when its spec
chain is approved and its exit criteria hold.

| Milestone | Goal | Exit criteria |
|---|---|---|
| M0 Foundation | Custom `User`, roles, `store_ids`, permission helper, context split, Mongo backend wired | A user logs in, receives a role, and every list endpoint filters by their stores |
| M1 Workforce | Employees and shifts with role rules | A manager creates, edits, and deletes a shift in their store. A barista reads the schedule. Cross store access is refused by a test |
| M2 Inventory | `Stock` and `StockEvent`, deliveries, waste, counts, low stock | Online and store pools move independently. A count reconciles a shelf discrepancy. Tests prove isolation |
| M3 Inventory insight | Waste report and activity feed | A manager picks a date range and sees every waste event across items in their store, plus the last 20 stock changes as one timeline |
| M4 Shop | Browse, search, item page, cart, fake checkout, plus the site shell: landing page, navigation, footer, and a locations page reading the public store list | A visitor finds an item, adds two, checks out, and the order plus the online stock change are visible |
| M5 3D cafe | Walkable static scene that sells the brand and routes visitors to the shop | A visitor walks up to the window, reads the Services board, and follows the shop link. Verified with three source asserts plus one written manual checklist, not a browser test |
| M6 Portfolio polish | Demo data, README rewritten, screenshots, demo notes | A stranger understands the project from the README in under two minutes |
| M7 Management platform frontend | Staff screens as their own static frontend calling the staff API with bearer tokens: sign in and out, accounts, stores, employees, shifts, stock movements and counts, waste report, activity feed, and the staff order list, with actions limited to what the actor's role and stores allow. The management deploy is created in this milestone. | A manager signs in, creates, edits, and deletes a shift in their store; a barista signs in and reads their stores' schedule; a request outside the actor's stores shows the API's forbidden message, and write controls the actor's role does not allow are not offered; accounts, stores, employees, stock movement, count, waste report, activity feed, and staff order list screens all read and write through the real staff API; a product or employee name containing markup renders as text on every screen that shows it, with the CSP present; the management frontend calls only the configured API origin, and no client-side authorization is treated as security. |

M3 is the milestone that makes decision 18 necessary. Without a screen that reads events
across items, embedded arrays would have been the simpler choice.

## 7. Open decisions

| # | Question | Why it matters |
|---|---|---|
| 1 | Resolved as decisions 39 and 40 on 2026-12-09: the scene is its own static deployment, linked to the shop by an absolute URL. | Kept so the rows below keep their numbers. |
| 2 | Resolved as decision 29: the shop sells packaged goods only. | Kept so the rows below keep their numbers, which earlier specs cite. |
| 3 | What does "portfolio ready" require beyond working code? | Live deployment, screenshots, and a written story all cost time that could go into features. |
| 4 | Resolved as decisions 41 to 44 on 2026-12-14: four independent deploys with no provider requirement, bearer token auth, a business hours warm pinger, and uploaded images stored in MongoDB. | Kept so the rows below keep their numbers. |
| 5 | When does a branch pool begin accepting sold movements, and what reference does a branch sale carry? | Decision 15 keeps a sale online only for now. Until a point of sale exists, counter shrinkage is visible only as a count discrepancy. |
| 6 | When can the deployment move to a host that never sleeps? Preferred but deferred. The project wants one as it evolves; no free, no-card host that offers this was found today. | A host that never sleeps removes the idle wake delay for the first visitor, but today it costs money, a card, or both. |
| 7 | When should uploaded product images move from MongoDB storage to an object store with an S3 compatible API? Deferred until the catalogue grows. | Object storage keeps the database small and lets images load while the API sleeps, but adds an account and a dependency; the current demo catalogue fits the 512 MB cluster. |

## 8. Glossary

- **Store**: one physical coffee shop. The `stores` model.
- **Product**: one thing that can be stocked or sold. The `catalog` model. Called an item in prose.
- **Shop**: the customer facing surface. Browse, cart, checkout. Sells from the online pool.
- **Supply**: an item that is stocked but never sold. Not a separate model, just an item with `sellable = False`.
- **Pool**: a place that holds stock. Either one store, or the single online pool.
- **Movement**: a relative stock change. `RECEIVED`, `SOLD`, or `WASTE`.
- **Count**: an absolute observation of what is on the shelf. Sets the baseline.
- **Context**: one Django app with its own models and public service functions.
- **Staff role**: `ADMIN`, `REGIONAL_MANAGER`, `MANAGER`, `SUPERVISOR`, `BARISTA`. Distinct from customer.
- **Spec chain**: the ordered artifacts Spec, Plan, Tasks required before code.

## 9. How work flows

1. A macro question lands here, in section 4 or section 7.
2. A milestone is chosen from section 6.
3. `specs/NNN-slug/spec.md` is written for a slice of that milestone.
4. Plan, then tasks, then code. Constitution governs the whole chain.
5. If a feature reveals that a decision in section 4 was wrong, change it here first, with
   a date and a reason, then write the code.
