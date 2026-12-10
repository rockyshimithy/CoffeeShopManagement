# Feature Specification: M5 3D Cafe: Walkable Trailer That Routes to the Shop

**Feature Branch**: `feature/006-3d-cafe`

**Created**: 2026-12-09

**Status**: Settled

**Input**: User description: "M5 3D cafe from docs/MACRO.md: a walkable Three.js coffee trailer that sells the brand and routes the visitor to the shop. It ships as its own static site, reads nothing from the API, and is verified by three source asserts plus one written manual walkthrough."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A visitor walks up to the trailer and reaches the shop (Priority: P1)

A visitor opens the scene with no account. They see a coffee trailer standing on a small piece of ground under a sky, with a service window and a lit plaque beside it. A control hint tells them how to move. They walk up to the window, the plaque reacts when they look at it, and clicking it takes them to the shop's home page.

**Why this priority**: This is the milestone's exit criterion and its only job. Everything else in this feature is decoration on top of "a visitor arrives and leaves through the shop door".

**Independent Test**: Build the scene, open it in a desktop browser, use the keyboard to walk to the window, activate the shop plaque, and confirm the browser lands on the configured shop home. Nothing else in this spec needs to exist for this to work.

**Acceptance Scenarios**:

1. **Given** a visitor with no account, **When** the scene finishes loading, **Then** the trailer, the ground, the sky, and the service window are visible, and a control hint is shown.
2. **Given** the control hint is shown, **When** the visitor presses a movement key, whether during the intro ease or after it, **Then** the camera moves and the hint disappears.
3. **Given** the visitor is outside the trailer, **When** they walk toward the shell, **Then** the camera stops at the walkable boundary and never passes through the trailer.
4. **Given** the visitor is near the window, **When** they look at the shop plaque, **Then** the plaque shows its gaze highlight and address label, in touch input mode as well as pointer input mode.
5. **Given** the plaque is highlighted, **When** the visitor clicks it, **Then** the browser navigates to the configured shop address in the same tab.
6. **Given** the visitor has asked their system for reduced motion, **When** the scene loads, **Then** the introductory camera move is skipped.
7. **Given** a browser that cannot start 3D rendering, **When** the visitor loads the page, **Then** a plain text block describes the scene and offers the shop link.

---

### User Story 2 - A visitor presses the espresso machine (Priority: P2)

Behind the service window stands an espresso machine. The visitor clicks it, and it runs one fixed sequence: the button moves, steam rises, a cup fills, and the machine settles back to idle. It can be triggered again after it finishes.

**Why this priority**: It is the scene's proof of animation and material work. It is the difference between a static model and an interactive demonstration, and it earns the word "interactive" in the milestone.

**Independent Test**: Open the scene, click the machine from outside the window, watch the sequence complete, and click it a second time. No other interaction needs to exist.

**Acceptance Scenarios**:

1. **Given** the machine is idle, **When** the visitor clicks it, **Then** one fixed sequence plays and the machine returns to idle on its own.
2. **Given** the sequence is playing, **When** the visitor clicks again, **Then** the second click is ignored and the sequence is not restarted.
3. **Given** the sequence has finished, **When** the visitor clicks again, **Then** it plays again.
4. **Given** the sequence is playing, **When** the visitor switches tabs and returns, **Then** the machine is idle rather than frozen mid sequence.
5. **Given** the visitor has asked for reduced motion, **When** they trigger the machine, **Then** the sequence is shortened to a single 0.35 s state change rather than a full animation.

---

### User Story 3 - The visitor looks around on a phone or by keyboard (Priority: P3)

The same visitor opens the scene on a phone. Dragging one finger looks around, and tapping an interactive object does the same thing a click does on a desktop. A visitor who never touches a pointer can still reach the shop plaque and the Services board by keyboard.

**Why this priority**: A portfolio scene that is unusable on a phone is a bad first impression, and a keyboard-only visitor must still be able to leave through the shop door. It is below P1 and P2 because the scene is complete without it, but it decides whether the finished thing is presentable.

**Independent Test**: Load the scene on a touch device, drag to look, tap the machine and the plaque, and confirm both behave like clicks. Then load it on a desktop, press Tab until the Shop focus proxy has focus, and press Enter. The Services board and its focus proxy are verified in US4.

**Acceptance Scenarios**:

1. **Given** a desktop visitor, **When** the pointer rests on a secondary object, **Then** that object highlights and shows its text label, and the label clears when the pointer leaves.
2. **Given** a touch visitor, **When** they drag one finger, **Then** the camera looks around and no hover labels appear.
3. **Given** a touch visitor, **When** they tap the machine or the plaque, **Then** the same action runs as a desktop click. The board tap is verified in US4 scenario 1.
4. **Given** a keyboard visitor, **When** they press Tab, **Then** focus reaches the Shop and Services focus proxies, and Enter activates the focused item. The Services proxy activation is verified in US4 scenario 1, because the board and the panel land there.
5. **Given** a portrait phone, **When** the page loads, **Then** the whole scene is visible with no horizontal scrolling.

---

### User Story 4 - A visitor reads the Services board (Priority: P4)

On the trailer's outside wall, beside the service window (hatch), hangs a Services board. The visitor clicks or taps it, the camera eases to face it, and a readable panel opens listing the five services: Software Engineering, 3D, Cooking, Games, and VR/XR.

**Why this priority**: It turns the scene into a working portfolio menu. It is last because it carries the only external dependency in the feature, which is its content, and the other three stories ship without it.

**Independent Test**: Open the scene, activate the board by click, by tap, and by Enter on the Services focus proxy, confirm five rows in the recorded order, close the panel three ways, and confirm movement resumes. This story carries the board tap and Services proxy checks deferred by US3.

**Acceptance Scenarios**:

1. **Given** the visitor is outside, **When** they click or tap the Services board, or press Enter on the Services focus proxy, **Then** the camera eases toward the board and a panel opens.
2. **Given** the panel is open, **When** the visitor reads it, **Then** it lists exactly five rows in this order: Software Engineering, 3D, Cooking, Games, VR/XR.
3. **Given** the panel is open, **When** the visitor activates the close control, presses Escape, or clicks outside the panel, **Then** it closes and the camera is free again.
4. **Given** the panel is open, **When** the visitor presses a movement key, **Then** nothing moves until the panel is closed.
5. **Given** a 320 pixel wide screen, **When** the panel opens, **Then** each service name renders at a font size of at least 16 CSS pixels and the panel has no horizontal scrolling.
6. **Given** the panel is open, **When** the visitor inspects the network activity, **Then** the service names came from the scene's own authored list and no request was made for them.

---

### Edge Cases

- A browser cannot start 3D rendering, or WebGL is disabled: the text fallback with the shop link is shown.
- The per-deployment shop address is missing, empty, or not an absolute address: the shop link is hidden and the fallback text is shown, never a broken link.
- A deploy ships the committed local development address by mistake: the manual deploy check (quickstart step 11) catches it. The source assert only guarantees the address is absolute, so it passes the localhost default and cannot catch this case.
- A deploy rewrites the address but the visitor has JavaScript disabled: the fallback anchor keeps the committed local default, because markup cannot read config.js. This is the accepted tradeoff in research.md R10, recorded by the deploy check and the walkthrough.
- The visitor asks for reduced motion: introductory camera move and machine animation are shortened.
- The visitor switches tabs mid animation: the machine is idle on return, not frozen.
- The window is resized or the phone is rotated: the scene fills the viewport with no horizontal scroll.
- A device with a very high pixel ratio: rendering is capped so the scene stays responsive.
- A slow device: the scene may drop frames, but every interaction still completes.
- The visitor walks into a corner of the walkable area: movement stops without jitter or clipping.
- JavaScript is disabled: the page still carries the fallback text and the shop link.
- The panel is open and the visitor presses Escape while also holding a movement key: the panel closes, then movement resumes.

## Requirements *(mandatory)*

### Functional Requirements

**Shipping and boundaries**

- **FR-001**: The scene MUST ship as a set of static files that run with no application server behind them.
- **FR-002**: Every asset reference MUST be relative, so the site works at a domain root and at a subpath.
- **FR-003**: The scene MUST render a coffee trailer exterior, a ground plane, a sky, and the counter interior visible through the service window.
- **FR-004**: The page MUST carry a plain text fallback in its markup, hidden once the scene starts successfully and shown when 3D rendering cannot start, JavaScript is unavailable, or the shop address is invalid (FR-024). It MUST describe the scene in two lines, list the five service names, and offer the shop link, except when FR-024 removes that link for an invalid address. Whenever the fallback is shown, the control hint (FR-010) MUST be hidden with it.
- **FR-005**: The scene MUST make no runtime request to any third-party host. For this rule, first party means the static site's own origin and the configured shop address (FR-023); every other host is third party. The Plaque's navigation to the shop address (FR-021) is first party.
- **FR-006**: The scene MUST NOT read the project's API and MUST NOT contain product names, prices, or stock numbers.

**Movement and input**

- **FR-007**: On a device with a pointer and keyboard, the visitor MUST be able to walk with the keyboard and look with the pointer, and release the pointer lock with Escape.
- **FR-008**: On a touch device, the visitor MUST be able to look by dragging one finger and trigger interactions by tapping.
- **FR-009**: The camera MUST stay inside a bounded 12 m by 12 m yard with the trailer on its far edge, and MUST never pass through the trailer shell, so the camera is kept out of the trailer's inflated footprint at every frame.
- **FR-010**: A control hint MUST be shown until the visitor's first successful input, meaning a movement key, canvas click, tap, or proxy focus that the scene accepts, and MUST be dismissed by it and stay dismissed for the rest of the page's life. It MUST also be hidden whenever the fallback (FR-004) is shown.
- **FR-011**: A keyboard-only visitor MUST be able to reach and activate the Plaque and the Services board through their focus proxies, and MUST be able to close the panel.

**Interactions**

- **FR-012**: The espresso machine MUST run one fixed animation sequence on activation, return to idle by itself, and be repeatable.
- **FR-013**: The espresso machine MUST ignore activation while its sequence is playing.
- **FR-014**: Secondary objects, meaning the Services board and the espresso machine, MUST highlight and show a text label while the pointer rests on them, and clear when it leaves. The Plaque is not a secondary object: it reacts to gaze (FR-021).
- **FR-015**: Once the scene has entered touch input mode, it MUST NOT show a hover label, hover highlight, or hover raycast, even when the device also has a fine pointer. In this requirement, "highlight" always means the hover highlight of FR-014; the Plaque's gaze highlight and address label (FR-021) are gaze feedback, not hover, and still run in touch input mode. Touch input mode is entered by the first `pointerdown` with `pointerType: "touch"`; a later mouse pointer down returns the scene to pointer mode.
- **FR-016**: Activating the Services board MUST ease the camera toward the board and open a panel.
- **FR-017**: The panel MUST list exactly five services, one per row, in the recorded order, as text authored in the scene's own source. The array in `3d-cafe/src/services.js` is the authoritative copy; the same five names in the fallback markup MUST match it.
- **FR-018**: The panel MUST close on the close control, on Escape, and on a click outside the panel, meaning a click whose target is the dialog element and whose point lies outside the dialog's border box, so a click on the dialog's own padding does not close it, and the camera MUST be free afterwards.
- **FR-019**: While the panel is open, camera movement and other interactions MUST be suspended.
- **FR-020**: The panel MUST be operable by keyboard and MUST identify itself as a dialog to assistive technology.
- **FR-021**: The Plaque MUST be the lit address panel on the counter at the open hatch, showing the shop address as text. It MUST be the scene's only outbound link, it MUST point at the configured shop address when JavaScript runs (with JavaScript disabled the fallback anchor keeps the committed default, see Edge Cases and research.md R10), it MUST open in the same tab, it MUST work by click and by tap, and it MUST highlight and show its address label while the visitor looks at it, in pointer and touch input modes alike, because gaze feedback is not the hover feedback that FR-015 suppresses (US1 scenario 4, contract section 5). No QR code ships in this milestone.
- **FR-022**: The scene MUST NOT contain a second outbound link in this milestone.

**Configuration**

- **FR-023**: The shop address MUST come from a per-deployment configuration value read at load, with a committed local development default, so one build serves every environment.
- **FR-024**: If that value is missing, empty, or not an absolute `http` or `https` address, the scene MUST treat it as a failed start: keep the fallback text visible, keep the scene hidden, and offer no shop link.

**Presentation and resilience**

- **FR-025**: Rendering MUST use a capped device pixel ratio so high density screens do not degrade responsiveness.
- **FR-026**: Rendering MUST suspend while the tab is hidden and resume when it returns.
- **FR-027**: The scene MUST fill the viewport on resize and on orientation change, with no horizontal scrolling.
- **FR-028**: The scene MUST open with a 2.5 second camera ease that hands over control when it ends, and MUST skip that ease entirely when the visitor prefers reduced motion. It MUST also shorten the machine animation under that preference.
- **FR-029**: The scene MUST run the walkthrough with no console error.

**Verification**

- **FR-030**: The built output MUST be self-contained: exactly four files, the page `index.html`, the stylesheet `styles.css`, the configuration value `config.js`, and the script asset `app.js`, with no file other than those four requested at runtime before the outbound navigation to the shop (FR-005, contract section 1).
- **FR-031**: Three source asserts MUST exist: the committed shop address is an absolute address, the scene source contains no third-party request, and the service list holds exactly five entries.
- **FR-032**: One written manual walkthrough MUST exist with a results block, and its observed result MUST be recorded against the task that runs it.
- **FR-033**: Any visitor input during the intro ease MUST cancel it and leave the camera on the standing pose, so the scene has exactly one starting position. The cancelling input MUST NOT be swallowed: it is honoured on the next frame, so a held movement key moves the camera from the standing pose, and it still counts as the first successful input for FR-010.

### Key Entities *(include if feature involves data)*

- **Services entry**: one row of the Services board. It holds a plain name and a fixed position in the list. Five entries exist, authored in the scene's source. There is no description, no icon, and no link in this milestone.
- **Scene configuration**: the shop address for one deployment. One absolute address, one value, replaced per environment without rebuilding the scene.
- **No stored data**: the scene stores nothing about the visitor, sends nothing, and keeps no state beyond the open page. There is no database, no session, and no API.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The scene reaches a usable state, meaning the camera responds to input, within 3 seconds on a mid range laptop, defined as a machine with 4 or more CPU cores, 8 GB or more RAM, and integrated graphics, over a 10 Mbit connection, measured once and recorded with the browser, version, operating system, hardware acceleration state, CPU model, and RAM of the test machine.
- **SC-002**: The transferred JavaScript for a cold load is under 250 KiB (256000 bytes) compressed, measured on the built output, where that JavaScript is `app.js` plus `config.js`, the two transferred scripts.
- **SC-003**: The recorded walkthrough run shows zero requests to any third-party host, where first party means the static site's own origin and the configured shop address (FR-023), measured once in the network tab across the whole walkthrough including the final Plaque navigation, and recorded.
- **SC-004**: The recorded deploy rewrite check (quickstart.md step 11) shows the shop address in the deployed configuration equals the environment's shop address, and that a committed default cannot ship unnoticed. The JavaScript-disabled fallback anchor is the one recorded exception (research.md R10).
- **SC-005**: The recorded walkthrough attempt with the shop plaque lands on the shop's home page, measured once and recorded.
- **SC-006**: The built output contains zero product names or prices, checked by grepping the four `3d-cafe/dist/` files for the six demo product names and six literal price strings from `populate_shop` (`Ethiopia Guji`, `House Blend`, `Kenya Nyeri`, `Decaf Colombia`, `Ceramic Mug`, `Paper Filters`; `12.50`, `9.00`, `13.50`, `11.00`, `8.00`, `4.50`), reading the authored files (`index.html`, `styles.css`, `config.js`), and confirming none of those three contains a currency symbol or one of those twelve literals. A demo stock count is a small integer that cannot be told apart from a layout value, so the check uses the names and price strings as the product data signals, and FR-006's stock clause holds by construction, since the scene reads no product data source. Bare numeric layout values in `styles.css` are not product data, with the observed result recorded in `walkthrough.md`.
- **SC-007**: A visitor who has never seen the scene reaches the shop page in under 30 seconds from opening it, measured once and recorded.
- **SC-008**: The walkthrough passes on one desktop browser and one touch device, with the browser name, version, operating system, and hardware acceleration state recorded.

## Assumptions

- A scripted build step produces the deployed files. The deployed site needs no runtime backend.
- The five service names are the ones already agreed: Software Engineering, 3D, Cooking, Games, VR/XR. Descriptions and icons are a later content change, not part of this milestone.
- The exit is a plaque on the counter at the open hatch, angled up toward the visitor. A QR code is a deferred experiment, not part of this milestone.
- The Services board has no outbound link in this milestone. A link out from it is a future possibility, parked so the option is not lost.
- Fixed dimensions, adjustable later without changing any behaviour: trailer body 3.0 m by 2.1 m by 2.45 m, roof about 2.9 m above ground, hatch 1.1 m wide on the long face with its sill at 1.15 m, eye height 1.65 m, Services board centre at 1.5 m, walkable yard 12 m by 12 m.
- Hosting for the static site is decided at deploy time. This milestone does not settle the project's overall deployment shape, which remains open decision 4 for M6.
- The management platform is a separate future milestone with its own front end. The scene does not link to it, and this repository does not link to it from the scene.
- Audio, analytics, multiplayer, physics beyond clamped movement, and a VR/XR mode are out of scope.

## Deferred Experiments

### The QR spike

**Question**: is a QR code at plaque scale still scannable after 3D texturing, at the planned viewing distance?

**Arithmetic**: with a 60 degree vertical view and 1080 pixels, a 0.18 m QR covers about 140 pixels at 1.2 m, which is about 4.8 pixels per module for a 29 module code. Phone scanners generally need 4 to 5 pixels per module, so the answer is marginal and must be measured rather than assumed.

**Shape**: 30 minutes, two stages. Stage 1, plain HTML at 140 px and 187 px with normal and pixelated filtering, scanned by phone. Stage 2, one plane in a 3D scene at 0.22 m with mipmaps off, linear and nearest filtering, scanned at 1.2 m and 0.9 m. Record distance, pixels per module, filter setting, success, and seconds to scan.

**Decision rule**: scans at 1.2 m in under 2 seconds means the QR becomes a primary affordance and the plaque carries a 0.22 m code. Scans only closer, or only with nearest filtering, means enlarge the plaque or keep the address primary. Fails everywhere means the address text stays the only exit.

**Default taken in M5**: the address text is the exit and no QR ships. This is the cheap path, and the experiment stays open.

## Out of Scope

- The management platform front end, in any form.
- Any read from the project's API, and any product, price, or stock data.
- A link from the shop back to the scene, which belongs to M6.
- A browser test tool, deferred by decision 40 until the management front ships or a client side rule cannot be verified from the server.
- Audio, analytics, and a VR/XR mode.
- Choosing the production host for any surface.
