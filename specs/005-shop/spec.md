# Feature Specification: M4 Shop: Shop Surface, Cart, and Fake Checkout

**Feature Branch**: `feature/m4-shop`

**Created**: 2026-12-01

**Status**: Draft

**Input**: User description: "M4 Shop: browse, search, item page, cart, fake checkout, plus the
site shell: landing page, navigation, footer, and a locations page reading the public store
list. Exit criterion is macro section 6."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A visitor finds an item and opens it (Priority: P1)

A visitor with no account lands on the shop, reads a list of items in alphabetical order, types
a word into one search box, and opens an item. The list says only whether an item is in stock or
sold out. The item page says how many the visitor may add while the number is small enough to
matter, and the add control stops at that number.

**Why this priority**: Nothing else in the shop works without a readable catalogue. This is the
first public read in the project, and it proves that an anonymous visitor can reach data that has
until now been staff only.

**Independent Test**: Populate five items, two of them sold out, one with no price, and one not
sellable. Read the list, search for a word that appears in one description, and open one item.
Confirm the hidden item and the unpriced item never appear, and that the sold out items do appear
with the right label.

**Acceptance Scenarios**:

1. **Given** six sellable priced items, **When** the list is read, **Then** all six appear in
   alphabetical order by name, 20 per page.
2. **Given** an item whose description holds the word "honey", **When** the visitor searches for
   "honey", **Then** that item appears, along with every item whose name or description holds the
   word as a substring.
3. **Given** a search that matches nothing, **When** the list is read, **Then** the answer is an
   empty list, not an error.
4. **Given** an item that is not sellable, or has no price, **When** the list is read, **Then** it
   does not appear, and its own address answers not found.
5. **Given** an item with 5 in the online pool, **When** the item page is read, **Then** it shows
   that the visitor may add at most 5.
6. **Given** an item with 120 in the online pool, **When** the item page is read, **Then** it says
   in stock with no number, and the add control allows at most 99.
7. **Given** an item with no online stock record at all, **When** the item page is read, **Then**
   it shows sold out and the add control is disabled.
8. **Given** a search of 101 characters, **When** the list is read, **Then** the search is refused
   with a clear message.

---

### User Story 2 - A visitor fills a cart and checks out (Priority: P1)

A visitor adds two items, opens the cart, changes one quantity, and presses checkout. The cart
survives a page reload and a closed tab. The cart shows current names and prices from the server,
never a price the visitor could edit. If one line cannot be sold, the cart says so before the
visitor presses checkout, and nothing is added to or removed from the cart without the visitor
asking. A successful checkout shows a confirmation page with a reference and the total, and the
online numbers for those items fall by exactly what was bought.

**Why this priority**: This is the M4 exit criterion. It is also the first multi record write in
the project, so it is where all or nothing has to be true.

**Independent Test**: Populate one item with 5 online and one with 2. Add 2 of the first and 3 of the
second, press checkout, and confirm the attempt fails, the cart is unchanged, the online numbers
are still 5 and 2, the order count is zero, and no sale record exists. Reduce the second line to
2, press checkout, and confirm one order exists whose lines match the cart, the online numbers are
3 and 0, and one sale record exists per line.

**Acceptance Scenarios**:

1. **Given** a cart with 2 of an item, **When** the visitor reloads the page, **Then** the cart
   still holds 2 of that item.
2. **Given** a cart with 2 of an item priced at 12.50, **When** the cart page is read, **Then** the
   line total is 25.00 and the order total is 25.00, both from the server.
3. **Given** a cart with 21 lines, **When** checkout is pressed, **Then** the attempt is refused
   and nothing changes.
4. **Given** a cart that holds the same item twice, **When** checkout is pressed, **Then** the
   attempt is refused and nothing changes.
5. **Given** a line of quantity 100, or 0, or 2.5, **When** checkout is pressed, **Then** the
   attempt is refused and nothing changes.
6. **Given** a line whose online quantity fell below the cart quantity, **When** the cart page is
   read, **Then** that line is marked with the available maximum, it is excluded from the total,
   and checkout is blocked.
7. **Given** a line whose item became not sellable, **When** the cart page is read, **Then** that
   line is marked as no longer available, it is excluded from the total, and checkout is blocked.
8. **Given** every line can be sold, **When** checkout succeeds, **Then** the answer carries a
   reference, the total, and the placement instant.
9. **Given** a successful checkout, **When** the order is read back, **Then** each line holds the
   item name, unit, quantity, and unit price from the moment of the sale.
10. **Given** two visitors buy the last unit at the same time, **When** both press checkout,
    **Then** exactly one succeeds, the other is told the item ran out, and the online quantity is
    zero.
11. **Given** a checkout that failed on one line, **When** every online quantity and every sale
    record is read, **Then** each is exactly what it was before the attempt.

---

### User Story 3 - A visitor reads the site shell and the locations page (Priority: P2)

A visitor opens the landing page, uses the navigation, reads the footer, and opens the locations
page to see every store with its address. The shell appears on every shop page, so the shop looks
like one site rather than a set of loose pages.

**Why this priority**: The shop is judged as a site, and the milestone scope names the shell. It
depends on the catalogue read but not on the cart.

**Independent Test**: Open the landing page, follow the navigation to the shop and to the
locations page, and confirm the footer appears on all three. Confirm the locations page lists
every store that exists.

**Acceptance Scenarios**:

1. **Given** three stores, **When** the locations page is read, **Then** all three appear with
   name, address, and postal code.
2. **Given** an anonymous visitor, **When** any shop page is read, **Then** navigation and footer
   are present and no sign in is requested.
3. **Given** a location page, **When** it is read, **Then** it holds no stock number and no staff
   data.

---

### User Story 4 - Staff read the order list (Priority: P2)

A person who can reach every store opens the order list and reads the newest orders first, with
their lines and totals. Someone who cannot reach every store is refused.

**Why this priority**: The milestone exit criterion says the order is visible. Without this, the
order exists only on a page the visitor can close.

**Independent Test**: Place two orders, then read the list as an admin, as a barista, and with no
session. Confirm the admin sees both newest first, the barista is refused, and an anonymous caller
is refused.

**Acceptance Scenarios**:

1. **Given** two placed orders, **When** an admin reads the list, **Then** both appear, newest
   first, 20 per page.
2. **Given** a barista, **When** the list is read, **Then** the answer is refused.
3. **Given** no session, **When** the list is read, **Then** the answer is refused.

### Edge Cases

- An item is sold out but still readable at its own address.
- An item becomes hidden after it was added to a cart.
- An item is deleted after it was added to a cart.
- An item has no online stock record at all.
- Stock drops between the cart page render and the checkout press.
- Two visitors take the last unit at the same moment.
- A reference that belongs to no order is requested.
- An item has no image.
- The visitor clears browser storage mid session.
- A search contains only spaces.
- A search is longer than 100 characters.

## Requirements *(mandatory)*

### Functional Requirements

**Access**

- **FR-001**: The shop MUST let a visitor browse, search, open an item, hold a cart, and check out
  without an account and without a session.
- **FR-002**: The staff surface MUST keep its current answers. No staff address may begin to serve
  an anonymous caller, and no staff payload may change shape.
- **FR-003**: No public answer may contain an internal threshold, a branch stock number, or any
  other staff only field.

**Browsing and search**

- **FR-004**: The shop MUST list every item that is sellable and has a price, alphabetically by
  name, 20 per page, and up to 100 per page when asked.
- **FR-005**: The list MUST accept one free text search over item name and description. Matching
  MUST be case insensitive and must match substrings.
- **FR-006**: A search longer than 100 characters MUST be refused with a message that names the
  limit.
- **FR-007**: A search that matches nothing MUST answer an empty list, not an error and not a not
  found.
- **FR-008**: Items with the same name MUST keep one relative order across pages and across
  requests.

**Availability**

- **FR-009**: The list MUST label each item "In stock" or "Sold out" and MUST NOT show a number.
- **FR-010**: The item page MUST state the online quantity as the maximum the visitor may add when
  that quantity is below 99.
- **FR-011**: When the online quantity is 99 or more, the item page MUST say "In stock" and limit
  the add control to 99.
- **FR-012**: An item with an online quantity of zero, or with no online stock record, MUST be
  shown as sold out, MUST stay readable at its own address, and MUST NOT be addable.
- **FR-013**: The online quantity MUST come from the online pool only. A branch pool MUST never
  contribute to a number the shop shows.

**Hidden items**

- **FR-014**: An item that is not sellable, or has no price, MUST NOT appear in the list, in a
  search result, or in a cart answer, and its own address MUST answer not found.

**Cart**

- **FR-015**: The cart MUST hold item identifiers and whole number quantities only. It MUST NOT
  hold a price, a name, or a total.
- **FR-016**: The cart MUST survive a page reload, a closed tab, and a browser restart. It MUST NOT
  depend on a server side session.
- **FR-017**: A line quantity MUST be a whole number from 1 to 99. A cart MUST hold at most 20
  lines and MUST NOT hold the same item twice.
- **FR-018**: The cart page MUST show, for every line, the current name, unit, unit price, line
  total, and the order total, all read from the server at the time of the request.
- **FR-019**: The cart page MUST resolve every line in one request of at most 20 identifiers, and
  MUST report an identifier it cannot resolve instead of failing the whole answer.
- **FR-020**: A line whose item is gone, hidden, or sold out MUST be marked, MUST be excluded from
  the total, and MUST block checkout until the visitor removes it.
- **FR-021**: A line whose quantity exceeds the current online quantity MUST be marked with the
  available maximum and MUST block checkout until the visitor adjusts it.
- **FR-022**: The shop MUST NOT add, remove, or reduce a cart line without an explicit visitor
  action.

**Checkout**

- **FR-023**: Checkout MUST be all or nothing. Either the order exists, the online quantity moved
  for every line, and a sale record exists for every line, or no part of the attempt remains.
- **FR-024**: When any line cannot be sold, the whole attempt MUST fail, name the item, and leave
  the cart untouched.
- **FR-025**: A cart that breaks FR-017 MUST be refused without changing anything.
- **FR-026**: Checkout MUST price every line from the catalogue at the moment of the sale and MUST
  ignore any price supplied by the visitor.
- **FR-027**: A successful checkout MUST answer with the order reference, the total, and the
  placement instant.
- **FR-028**: When the same cart is submitted twice at the same moment against enough stock, the
  shop MUST place two orders. Preventing that is out of scope and stated in Assumptions.

**Order record**

- **FR-029**: Every order MUST carry a reference, a status, the placement instant, the total, and
  its lines.
- **FR-030**: Every order line MUST keep the item identifier, the item name, the unit, the whole
  number quantity, and the unit price from the moment of the sale.
- **FR-031**: The order total MUST equal the sum of its line totals, computed at the moment of the
  sale.
- **FR-032**: The reference MUST be unique, and MUST NOT be predictable from another order's
  reference.
- **FR-033**: The confirmation page MUST show the reference, the placement instant, the lines, and
  the total, without an account.
- **FR-034**: The confirmation page MUST answer not found for a reference that belongs to no
  order.
- **FR-035**: The shop MUST NOT provide an order lookup form and MUST NOT send an email.

**Staff view**

- **FR-036**: A person who can reach every store MUST read the orders, newest first, 20 per page.
- **FR-037**: A person who cannot reach every store MUST be refused, and an anonymous caller MUST
  be refused.
- **FR-038**: The order list MUST NOT be reachable from any shop page.

**Images**

- **FR-039**: An item MAY carry one image, given as a location.
- **FR-040**: When the location is empty, the shop MUST show a placeholder image.
- **FR-041**: The image's alternative text MUST be the item name.

**Site shell**

- **FR-042**: The shop MUST provide a landing page, navigation, and a footer, and navigation and
  footer MUST appear on every shop page.
- **FR-043**: The shop MUST provide a locations page that lists every store's name, address, and
  postal code to an anonymous visitor.
- **FR-044**: The locations page MUST NOT show a stock number or staff data.

### Key Entities *(include if feature involves data)*

- **Order**: one purchase. Holds a public reference, a status, the placement instant, the total,
  and its lines.
- **Order line**: one item in one order. Holds the item identifier, the item name, the unit, the
  whole number quantity, and the unit price at the time of the sale. It belongs to the order and
  has no life outside it.
- **Cart**: the visitor's working list before checkout. Holds item identifiers and whole number
  quantities only. It belongs to the browser, not to the server.
- **Item**: the thing being sold, read from the catalogue. Contributes its name, description,
  price, unit, and image.
- **Online quantity**: how many of an item the online pool holds. The only pool the shop sells
  from.
- **Store**: a physical shop, read only for the locations page.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A visitor with no account reaches a confirmation page from a cold start in under
  three minutes, measured by one manual run on the populated catalogue.
- **SC-002**: In the test suite, 100 percent of failed checkouts leave the order count, every
  online quantity, and every sale record exactly as they were before the attempt.
- **SC-003**: In the test suite, 100 percent of successful checkouts produce exactly one order per
  press, with lines equal to the cart, and exactly one sale record per line.
- **SC-004**: No public answer contains an internal threshold, a branch quantity, or a staff only
  field, checked by test on every public route.
- **SC-005**: Every staff address that refused an anonymous caller before this milestone still
  refuses it, and the 285 tests that existed before this milestone pass unchanged.
- **SC-006**: A cart of 20 lines resolves in one request and shows a price and an availability for
  every line.
- **SC-007**: In the test suite, 100 percent of sold out and over quantity lines are visible on the
  cart page before checkout is pressed.
- **SC-008**: The locations page lists every store in one page load for a catalogue of up to 20
  stores.

## Assumptions

- A demo catalogue will exist. The database is empty today, so populating items, images, and online
  quantities is part of this work.
- No payment provider, no customer account, no order history, and no email are in scope. The
  checkout is fake by design.
- A duplicate press is prevented only by disabling the control after the first press. Server side
  duplicate protection is out of scope and would arrive as an idempotency key.
- The visitor's browser can store the cart locally. A browser that cannot store it cannot hold a
  cart.
- The shop speaks English only. No translation is in scope.
- The shop sells packaged goods only, in whole units, and never sells from a branch pool.
- Only the online pool changes when an order is placed. Branch numbers are never shown and never
  touched.
- Images are supplied as a location by staff. Uploading files, and where those files live, is
  deferred with the deployment decision.
- The reference is given only to the visitor who placed the order, and there is no way to search
  for an order by reference on the site.
