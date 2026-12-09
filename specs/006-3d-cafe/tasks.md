# Tasks: M5 3D Cafe

**Input**: Design documents from `/specs/006-3d-cafe/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/interaction.md,
quickstart.md

**Tests**: Minimal by decision, not by omission. The constitution asks for tests, decision 40 fixes
their shape: three source asserts in `tests/test_cafe_scene.py` plus one written manual walkthrough.
No browser test tool. Every `cafe/src/*.js` module carries basic JSDoc type hints on its exported
bindings, so Principle 4's type-hint rule holds for the JavaScript surface as well as for the
Python test file. Each task below names the check that proves it, and the walkthrough tasks
record what was observed.

**Organization**: Tasks are grouped by user story so each story is independently testable, in the
order the spec prioritises them. US1 is the milestone's exit criterion and the MVP.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: Which user story this task serves (US1 to US4)
- Every task names the exact file it touches

## Path Conventions

One new top level folder, `cafe/`, plus one test file and one workflow edit. Build commands run
from `cafe/`, Python commands from the repository root. `cafe/dist/` is generated and ignored by
git, so nothing here commits a build output.

---

## Phase 1: Setup

**Purpose**: Confirm the ground is solid, add the only two dependencies the milestone allows, and
put the build gate in CI before the first line of scene code.

- [ ] T001 Confirm the baseline from the repository root: `git branch --show-current` (expected `feature/006-3d-cafe`), `node --version` (expected 22 or newer) and `npm --version` (expected present, 11.20.0 on this machine), `docker compose ps mongo` (expected healthy), `uv run pytest` (expected 384 passing), `uv run ruff check . && uv run ruff format --check .` (expected clean). Record the test count and the Node version in this file. Do not proceed while the baseline is red.
- [ ] T002 Create `cafe/package.json` with `"private": true`, `"type": "module"`, `"engines": { "node": ">=22" }`, `"scripts": { "build": "node build.mjs" }`, and exactly two exact pinned `devDependencies`: `three` and `esbuild` (no `^`, no `~`). Create `cafe/.gitignore` holding `node_modules/` and `dist/`. Then run `cd cafe && npm install`, which produces `cafe/package-lock.json`. Request the Kyaor's approval for the install command first, then record the two resolved versions and the installed sizes in this file (decision 39, R1).
- [ ] T003 Add one `cafe` job to `.github/workflows/ci.yml` beside `lint` and `tests`: `ubuntu-slim`, checkout, `actions/setup-node` with `node-version: 22` and npm caching, `npm ci` with `working-directory: cafe`, `npm run build -- --enforce-budget` with the same working directory, and `node --check cafe/dist/app.js` at the repository root (no `working-directory` override on that step), then, as its last step with `working-directory: cafe`, run the JSDoc check: `awk '/^export / && prev !~ /\*\/[[:space:]]*$/ {print FILENAME ": " FNR ": export without a JSDoc block"; bad=1} {prev=$0} END {exit bad}' src/*.js`, so CI fails when any exported binding lacks a JSDoc block directly above its `export` line (constitution Principle 4, tasks.md preamble JSDoc rule). Leave the two existing jobs untouched (R15).

**Checkpoint**: the baseline is green, the two dependencies exist with a lockfile, and the `cafe` CI job is wired to fail on a broken build or a bundle over budget once T004 and T009 land. No scene code exists yet.

---

## Phase 2: Foundational (blocks every story)

**Purpose**: the build, the page shell, the configuration value, the five names, the boot path, and
the DOM primitives every story uses. No story can be built or tested before this phase lands.

- [ ] T004 Create `cafe/build.mjs`: one esbuild build of `src/main.js` into `dist/app.js` with `bundle: true`, `format: "iife"`, `target: "es2022"`, `minify: true`, `sourcemap: false`; then copy `src/index.html`, `src/styles.css`, and `src/config.js` into `dist/`; then print the raw and gzipped byte size of `dist/app.js` and `dist/config.js` separately and their combined gzipped size (the sum of the two gzipped sizes); then, when `--enforce-budget` is passed, exit non zero when that sum is 256000 bytes (250 KiB) or more (FR-001, FR-030, SC-002, R1, R2). The build must be environment independent: no shop address is substituted at build time (FR-023).
- [ ] T005 [P] Create `cafe/src/index.html`: `lang="en"`, `viewport` without `user-scalable=no`, a `<canvas id="scene" hidden>`, a `<section id="fallback">` that is visible by default with two lines of description, the five service names as text, and `<a id="fallback-shop" href="http://localhost:8000/">`, `<p id="hint" hidden>` that starts hidden, so a page with JavaScript disabled shows no hint beside the fallback text, and is unhidden only by the boot path after the first successful frame, `<div id="label" aria-live="polite">`, `<div id="targets">` with `<button id="target-shop">Shop</button>` and `<button id="target-services">Services</button>`, and `<dialog id="panel" aria-label="Services">` containing `<ul id="panel-list">` and `<button id="panel-close">Close</button>`. Load them as contract section 1 shows: `<link rel="stylesheet" href="./styles.css">`, `<script src="./config.js"></script>`, and `<script src="./app.js" defer></script>`. Every asset reference is relative (FR-001, FR-002, FR-004, FR-010, FR-011, FR-020, FR-022, contract sections 1 and 2).
- [ ] T006 [P] Create `cafe/src/styles.css`: full viewport layout with no horizontal scroll at 320 px, canvas and fallback both filling the viewport with the fallback visible until hidden by script, the hint as a dismissible block whose `#hint` rule sets no `display` value that would override the `hidden` attribute in T005's markup (a `display: none` default plus an explicit reveal would also satisfy this), `#label` positioned absolutely above all 3D content, `#targets` hidden with off-screen positioning or clipping and revealed with a focus ring while it contains focus, never `display: none`, `visibility: hidden`, or the `hidden` attribute on the container or its buttons, so both proxies stay in the tab order, and the dialog with one service name per row at a font size of at least 16 CSS pixels and no horizontal scrolling at 320 px. No web font, no remote `@import` (FR-005, FR-020, FR-027, R11, R12).
- [ ] T007 [P] Create `cafe/src/config.js` holding exactly `window.CAFE_CONFIG = { shopUrl: "http://localhost:8000/" };` and `cafe/src/services.js` holding one exported array literal of five names in the recorded order: Software Engineering, 3D, Cooking, Games, VR/XR, with one `/** ... */` JSDoc block directly above the exported array (`@type {string[]}`), because the awk check in T003 fails any `export ` line without one. No description, icon, or link field, and no other export (FR-017, FR-023, assert 1 and 3, data-model).
- [ ] T008 Create `tests/test_cafe_scene.py` with exactly three tests and no database fixture: (1) `cafe/src/config.js` contains a `shopUrl` whose value parses with `urlsplit` as absolute with scheme `http` or `https`; (2) no file under `cafe/src/` contains `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, or `navigator.sendBeacon`, and the only absolute `http`/`https` URLs anywhere under `cafe/src/` are the committed shop default, appearing only as the `shopUrl` value in `config.js` and as the `href` of the single `#fallback-shop` anchor in `index.html` (any other absolute URL, or the default in any other spot, fails; comment lines are ignored); (3) `cafe/src/services.js` holds exactly the five recorded names, in order, extracted from the array literal, and the five names in `#fallback` in `index.html` match that array exactly. Resolve the source directory as `Path(os.environ.get("CAFE_SRC_ROOT", str(REPO_ROOT / "cafe" / "src")))` so T034 can point the asserts at scratch copies. Use `pathlib`, add no dependency, give the test functions and helpers basic type hints (Principle 4), and keep the file Ruff clean (FR-005, FR-031, R14).
- [ ] T009 Create `cafe/src/main.js` with the boot path: validate `CAFE_CONFIG.shopUrl` once with `new URL` (accept only `http:`/`https:`) before renderer creation and store the address or `null` as `shopUrl` in the runtime state (the single FR-024 validator, read later by `plaque.js`); when `shopUrl` is `null` or reading `CAFE_CONFIG` fails, call the failed start handler (FR-024) and stop before creating the renderer; then create the renderer in a `try`/`catch`; on a valid address, set the `#fallback-shop` `href` to `shopUrl` once at load (FR-021, R10); when `renderer.capabilities.isWebGL2` is false, keep `#fallback` visible with that corrected shop link, keep `#scene` hidden, and stop (FR-004); otherwise build the scene (empty at this phase, since `world.js` is wired in during T011), render one frame, then unhide `#scene`, hide `#fallback`, and unhide `#hint`; the hint is unhidden once, only here after the first successful frame, so every fallback path leaves it hidden; on any other error before the first successful frame keep the fallback with its corrected shop link and stop; after the first successful frame leave the fallback hidden, as contract section 9 requires. Every path that leaves `#fallback` visible also keeps the control hint hidden, so a movement hint never sits beside fallback text (FR-004, FR-010). The failed start handler keeps `#fallback` visible, hides the hint, keeps `#scene` hidden, sets `disabled` on `#target-shop` and `#target-services` so neither proxy is focusable or activatable while the fallback is terminal, removes `#fallback-shop`, and stops. `disabled` is used rather than a CSS hide, so the T006 ban on `display: none`, `visibility: hidden`, and `hidden` holds for the container. Add the loop with a `dt` clamp of 0.1 s, `setPixelRatio(Math.min(devicePixelRatio, 2))` re-applied on `resize` and `orientationchange` before the renderer is sized, resize on `resize` and `orientationchange` including camera aspect, and `visibilitychange` handling that stops the loop on hidden, calls the machine reset hook, and on visible resets the clock and restarts the loop. Expose the small runtime state object from `data-model.md` and the registered reset and update callbacks, so later modules attach without a second loop (FR-025, FR-026, FR-027, FR-004, R6, R8).
- [ ] T010 Create `cafe/src/ui.js` with the shared DOM primitives: `dismissHint()` on first successful input and never again, `setLabel(text, x, y)` and `clearLabel()`, `openPanel()` and `closePanel()` wrappers over `showModal()` and `close()`, and the routing functions `activateShop()` and `activateServices()` that every input path calls. Bind the three close paths on the dialog: the close button, the dialog's own Escape handling, and a click outside the panel, meaning a click whose target is the dialog element and whose point lies outside the dialog's border box, tested by comparing `event.clientX` and `event.clientY` with `dialog.getBoundingClientRect()` so a click on the dialog's own padding does not close it. Do not duplicate the camera or machine logic here; call the registered callbacks (FR-010, FR-014, FR-018, FR-020, R11, R13).

**Checkpoint**: `cd cafe && npm run build` produces four files in `cafe/dist/`, the page serves and the boot path runs (an empty canvas plus the hint on a WebGL2 browser with a valid address; the fallback with no hint and both proxies disabled otherwise), the three asserts pass, and `uv run pytest` is still green at 384 plus 3. The canvas stays empty until `world.js` lands in Phase 3.

---

## Phase 3: User Story 1, a visitor walks up to the trailer and reaches the shop (P1) MVP

**Goal**: the room exists, the visitor can walk and look, the lit plaque reacts to their gaze, and
clicking it leaves through the shop. This is the milestone's exit criterion.

**Independent Test**: serve `cafe/dist`, open it in a desktop browser, walk to the hatch with the
keyboard, look at the plaque, click it, and land on `http://localhost:8000/`. Nothing from US2, US3,
or US4 needs to exist for this to pass.

- [ ] T011 [US1] Create `cafe/src/world.js` with the ground plane, the sky, and the lighting: a large ground mesh with a canvas generated texture, a sky that fills the view, one hemisphere light and one directional light, and no shadow maps. Wire `world.js` into `main.js`'s boot (T009) so the scene builds the world instead of the empty Phase 2 placeholder. Keep every material and geometry creation in this file so R3's "no image asset" rule stays checkable (FR-003, R3).
- [ ] T012 [US1] In `cafe/src/world.js`, add the trailer shell: a 3.0 m by 2.1 m by 2.45 m body with a roof at 2.9 m, a real 1.1 m wide hatch opening on the front face whose sill sits at 1.15 m, an interior counter behind the sill, and a back wall, all using the plan's coordinates in `data-model.md` and generated panel textures. The hatch opening must be an opening, not a dark rectangle, so the counter is visible through it (FR-003, decision 40).
- [ ] T013 [US1] Create `cafe/src/plaque.js` with the lit plaque mesh at the open hatch, its canvas text face showing the validated `shopUrl` from the runtime state at a size readable from the closest walkable position at the trailer clamp (`z = -3.55`), where "readable" is one recorded manual judgement in T019 (the address line is legible from the clamp), not a measured pixel height (decision 40), and a lit and dimmed material pair. Add `setHighlight(on)` for the gaze state and a `dispose()` that frees the canvas texture. The plaque registers itself in the interaction registry under `shop-plaque` (FR-021, R4, R5).
- [ ] T014 [US1] In `cafe/src/plaque.js`, implement the exit using the address already validated by the boot gate: read `shopUrl` from the runtime state (T009 is the single FR-024 validator, so there is no second parse or validity branch here), navigate with `location.assign` in the same tab on activation. The failed-start case is handled once by the boot gate, which keeps `#fallback` visible, keeps `#scene` hidden, and removes `#fallback-shop`; never add a second link (FR-021, FR-022, FR-023, FR-024, R10).
- [ ] T015 [US1] Create `cafe/src/controls.js` with walk and collision: `WASD` plus arrow keys in the camera's horizontal plane at 2.0 m/s with normalised diagonals, eye height fixed at 1.65 m, yaw wrapping and pitch clamped to plus or minus 85 degrees, the yard clamp, and the inflated trailer footprint push out along `+z`. No physics, no gravity, no jump (FR-007, FR-009, R8).
- [ ] T016 [US1] In `cafe/src/controls.js`, add desktop look: pointer lock requested on the first canvas click, camera yaw and pitch driven by relative movement, Escape releasing the lock, and the hint dismissed on the first successful input. Expose `isLocked()` and a change callback for the other modules (FR-007, FR-010).
- [ ] T017 [US1] In `cafe/src/main.js`, add the intro ease: from (4.2, 1.65, 5.6) to the standing pose (0, 1.65, 3.4) over 2.5 s, facing the hatch throughout, with `sceneState` moving `BOOTING` to `INTRO` to `FREE`. Any input during the ease snaps the camera to the standing pose and goes straight to `FREE`, so there is exactly one starting position. The cancelling input is honoured on the next frame rather than swallowed, so a held movement key moves the camera from the standing pose and the cancel still dismisses the hint once (FR-010, FR-033). When `prefers-reduced-motion: reduce` is set, skip the ease and go to `FREE` at the standing pose (FR-028, FR-033, R8).
- [ ] T018 [US1] Create `cafe/src/pick.js` with one raycaster and the object registry from `data-model.md`: a per frame gaze raycast from the camera centre onto `shop-plaque` that runs in every input mode, a pointer raycast for hover on pointer devices only, hover highlight and hover label switching through `ui.js` for the secondary objects, and the Plaque's gaze highlight and address label in pointer and touch input modes alike (FR-015, FR-021), and the activation dispatch for click, tap, and keyboard that the later stories extend. Clear the label on leave, on pointer lock release, and when the panel opens (FR-011, FR-014, FR-015, FR-021, R7, R13).
- [ ] T019 [US1] Run the US1 independent test from `quickstart.md` steps 4, 5, and 10 on a desktop browser: scene loads with the hint, the hint clears on the first key, the yard and shell stop the camera, the plaque highlights on gaze, the address is legible from the trailer clamp, clicking lands on the shop home in the same tab, Escape releases the pointer, an invalid `config.js` hides the link and leaves neither proxy reachable by Tab, and the console shows no error. Record the observed result here (FR-029, SC-005).

**Checkpoint**: US1 is complete and shippable on its own. The milestone's exit criterion holds with US2, US3, and US4 absent.

---

## Phase 4: User Story 2, a visitor presses the espresso machine (P2)

**Goal**: the machine behind the window runs one fixed, repeatable sequence, refuses a second
press, and never freezes.

**Independent Test**: with US1 present, click the machine from outside the window, watch it settle
on its own, click again, then trigger it and switch tabs for 10 seconds. No other interaction is
needed.

- [ ] T020 [US2] Create `cafe/src/machine.js` with the espresso machine built from primitives behind the service window: body, group head, portafilter, button, steam wand, and cup, placed so it is visible through the hatch from the standing pose. Register it in the interaction registry under `espresso-machine` with the label "Espresso machine" (FR-003, FR-012, decision 40).
- [ ] T021 [US2] In `cafe/src/machine.js`, add the fixed sequence as one `update(dt)` timeline: button press, steam, cup fill, settle, then the idle values and `machineState` back to `IDLE`. Ignore activation while `PLAYING`. Make it repeatable after it ends (FR-012, FR-013, R9).
- [ ] T022 [US2] In `cafe/src/machine.js`, add the two reset paths: a `reset()` called on `visibilitychange` to hidden that returns every part to idle immediately, and a reduced motion path that replaces the timeline with one 0.35 s state change. Wire both to the hooks exposed by `main.js` (FR-028, US2 scenarios 4 and 5, R9).
- [ ] T023 [US2] Run the US2 independent test from `quickstart.md` step 6: one sequence plays to the end unattended, a second click during it is ignored, a later click plays it again, and a tab switch of 10 seconds returns it to idle with no console error. Record the observed result here (FR-012, FR-013, FR-029).

**Checkpoint**: US2 works without US3 or US4 present.

---

## Phase 5: User Story 3, the visitor looks around on a phone or by keyboard (P3)

**Goal**: the same interactions work by one finger and by Tab and Enter, and nothing about hover
leaks onto touch.

**Independent Test**: on a touch device, drag to look, tap the machine and the plaque, and confirm
both act like clicks with no hover label. On a desktop, Tab to the Shop focus proxy and activate it
with Enter. The board tap and the Services proxy activation are verified in T033, because the board
and the panel rows land in Phase 6.

- [ ] T024 [US3] In `cafe/src/controls.js`, add touch look: one finger drag rotates yaw and pitch with the same clamps, the drag never moves the camera, and the mode switches `inputMode` to `TOUCH` on the first `pointerdown` with `pointerType: "touch"` (a later mouse pointer down returns it to `POINTER`), calling `dismissHint()` once on that first accepted touch input (FR-008, FR-010, FR-015, US3 scenario 2, R7).
- [ ] T025 [US3] In `cafe/src/pick.js`, add tap activation with the 10 px and 200 ms threshold and the input-mode gate: while `inputMode` is `TOUCH`, no hover raycast runs, no hover highlight is set, and no hover label is bound, while the per-frame gaze raycast on the Plaque and its gaze highlight and address label still run (FR-021), even on a hybrid device with a fine pointer; a later mouse pointer down returns `inputMode` to `POINTER` and restores hover. A tap on any registered object, including the machine and the plaque, runs the same action as a click; the board tap is verified in T033, because the board lands in Phase 6 (FR-008, FR-014, FR-015, FR-021, US3 scenarios 2 and 3, R7).
- [ ] T026 [US3] In `cafe/src/ui.js`, wire the keyboard proxies: `#targets` is revealed on focus only through the off-screen or clipped technique from T006 (never `display: none`, `visibility: hidden`, or `hidden`, so both buttons stay in the tab order) and `dismissHint()` is called when either proxy receives focus, `#target-shop` and `#target-services` carry accessible names, Enter and Space call `activateShop()` and `activateServices()` (the Services action is verified in T033, because the board and the panel rows land in Phase 6), focus returns to the last proxy after the panel closes, and the canvas keeps no `tabindex`. A proxy gaining focus sets `inputMode` to `KEYBOARD`: while it is `KEYBOARD` no hover raycast runs and no hover label or highlight is set, so the focus ring on the proxy is the only highlight and a tab onto the proxies never lights the board or the machine in the scene, entering `KEYBOARD` does not re-enable hover on a device that was already in `TOUCH`, and only a mouse pointer down returns `inputMode` to `POINTER` and restores hover. T009's failed start handler is the single owner of `#targets` on the fallback path, because it disables both buttons there; this task owns only the running-scene reveal on focus and must not re-hide or re-disable `#targets` (FR-010, FR-011, FR-015, FR-020, US3 scenario 4, R12).
- [ ] T027 [US3] Run the US3 independent test from `quickstart.md` step 8: drag look on a touch device, a tap on the machine and on the plaque (each acts like a click), no hover label on touch, Tab reaching both proxies with Enter on Shop loading the shop, and a portrait phone with no horizontal scroll. Do not test the board tap, the Services proxy activation, or the 320 px panel here: those need US4 and are verified in T033. Record the observed result here, naming the browser, version, OS, and hardware acceleration state (FR-027, SC-008, US3 scenarios 2 to 5).

**Checkpoint**: US3 works on top of US1 and US2. A phone visitor can look, tap the machine, and leave through the plaque; a keyboard visitor can leave through the Shop focus proxy. The board and the Services proxy action are not functional until US4, while the Services proxy itself stays focusable from Phase 2, so their tap and keyboard checks are verified in T033.

---

## Phase 6: User Story 4, a visitor reads the Services board (P4)

**Goal**: the board on the exterior wall opens an HTML dialog listing the five names, the camera
eases to it, Movement suspends, and the panel closes three ways.

**Independent Test**: open the scene, activate the board, confirm five rows in the recorded order,
close the panel three ways, and confirm movement resumes. No network request carries the names.

- [ ] T028 [US4] Create `cafe/src/board.js` with the Services board mesh on the exterior wall left of the hatch at the plan's coordinates and size, using a canvas face for the heading and registering under `services-board` with the label "Services". Add a rest and a highlighted material for hover (FR-014, the board layout in `data-model.md`, decision 40).
- [ ] T029 [US4] In `cafe/src/board.js`, add the activation path: remember the current camera pose, ease yaw and pitch to face the board over 0.6 s with `panelState` going `CLOSED` to `EASING` to `OPEN`, then call `openPanel()`. On close, this module sets `panelState` to `CLOSED` at the close event itself, before the return ease starts, so input is allowed immediately; then it owns the camera ease back to the remembered pose, and any movement or look input during that ease cancels the remainder and is honoured on the next frame (FR-016, FR-018, FR-019).
- [ ] T030 [US4] Add the `panelState` input gate: add `isInputBlocked()` to the runtime state object exposed by T009, true while `panelState` is not `CLOSED`; then in `cafe/src/controls.js` skip both movement keys and look input (pointer look and touch drag look) and in `cafe/src/pick.js` skip activation, hover raycast, hover highlight, and label while that method returns true, so every input path shares one rule (FR-018, FR-019).
- [ ] T031 [US4] In `cafe/src/ui.js`, render `#panel-list` from `services.js` at load: exactly five `<li>` elements in array order, no sorting, no filtering, and no request. They are the only list content, and nothing in the panel links out (FR-017, FR-020, US4 scenarios 2 and 6).
- [ ] T032 [US4] Verify, without a second implementation pass, that the three close paths bound in T010 (close button, dialog Escape, a click outside the panel, meaning a click whose target is the dialog element and whose point lies outside the dialog's border box) all end in `closePanel()` with the camera free, focus back on the proxy, and a held movement key honoured on the next frame, and that the dialog exposes `role="dialog"` and its accessible name. Record the result here (FR-018, FR-019, FR-020, US4 scenario 3).
- [ ] T033 [US4] Run the US4 independent test from `quickstart.md` step 7 on a desktop and with a touch device or emulation: activate the board by click, by tap, and by Enter on the Services focus proxy, rows in the recorded order, movement and look input suspended while open, all three close paths, the camera free afterwards, the five names served with no network request, and the panel at 320 px with every service name at a font size of at least 16 CSS pixels and no horizontal scrolling. This is also where the board tap and Services proxy checks deferred by US3 are verified. Record the observed result here (FR-016 to FR-020, US3 scenario 4, US4 scenarios 1 to 6).

**Checkpoint**: all four stories exist. The board opens by click, tap, and the Services proxy, the panel reads at 320 px, and the scene is complete for this milestone.

---

## Phase 7: Verification and handoff

**Purpose**: make the three asserts proven rather than assumed, produce the walkthrough the spec
requires, record the measurements, and leave the tree ready for the reviewer.

- [ ] T034 Prove each assert fails when its rule breaks, without touching the repository: copy the needed `cafe/src/` files (`config.js`, `services.js`, `index.html`, and one `.js` source file) into a scratch folder under `/home/kyaor.guest/.pi/tmp/scratch/`, break one rule in each copy, including the fallback markup copy for assert 3, and run the asserts against the copy by setting `CAFE_SRC_ROOT` to that folder (the override from T008). Record the three failure messages here. Then run `uv run pytest tests/test_cafe_scene.py` against the real tree with `CAFE_SRC_ROOT` unset and record three passed (FR-031, R14).
- [ ] T035 Create `specs/006-3d-cafe/walkthrough.md`: the written manual walkthrough with a numbered step list covering US1 to US4, the fallback, reduced motion, invalid configuration, the deploy rewrite, a throttled low frame rate check, a desktop pointer hover check on the board and the machine, a desktop window resize check, a touch orientation rotation check, and an empty results table with columns `Step`, `Device`, `Observed result`, and `Pass`, one row per (numbered step, applicable device) pair, where the numbered step list names the devices that run it, plus nine SC result rows appended to that same table, using `Step` values `SC-001` to `SC-007` and one `SC-008` row for each of `Desktop` and `Touch (320 px)`, owned by T038 (SC-001, SC-002, SC-003, SC-007), T036 (SC-004, SC-005, SC-008 Desktop), T037 (SC-008 Touch (320 px)), and T039 (SC-006). Give every SC row a `Device` value: `Desktop` for all except `n/a` for SC-006, which is a build inspection, and `Touch (320 px)` for the second SC-008 row. Name the applicable device in each numbered step, matching the `Desktop` and `Touch (320 px)` values used by T036 and T037 (FR-032). The walkthrough also carries an Environment section with one row per device and columns `Browser`, `Version`, `OS`, `Hardware acceleration`, `CPU model`, and `RAM`; T036 and T037 fill those rows, and the SC-001 and SC-008 rows cite it.
- [ ] T036 Execute `walkthrough.md` on the desktop browser and fill its results table with `Desktop` in the Device column: every US1 and US2 step (including the plaque address legibility check at the trailer clamp), the keyboard proxy steps (Tab to each proxy, Enter to activate, with no pointer in use, including the Services proxy opening the panel), the reduced motion checks, the intro cancellation, the invalid configuration cases (each hides the link and leaves neither proxy reachable by Tab), the deploy rewrite check (quickstart step 11), the console check, the desktop hover step (rest the pointer on the board and on the machine; each highlights and shows its label, and the label clears when the pointer leaves), the window resize step (narrow the window to 320 px and widen it back; the canvas refills and there is no horizontal scroll), the WebGL-off fallback step (quickstart step 9), and the `Desktop` rows for the US4 board steps from quickstart step 7. The deploy rewrite row records SC-004 and both of its outcomes: the deployed address equals the environment's shop address, and the committed local default cannot ship unnoticed; the JavaScript-disabled fallback anchor keeps that default and is the one recorded exception (research.md R10). The plaque activation row records SC-005: the browser lands on the shop home page. Keep the network tab recording through that navigation, because the static site origin and the configured shop address are first party, so T038's SC-003 count covers the final navigation. Under a 6x CPU throttle, trigger the machine, open and close the panel, and activate the plaque, recording that each interaction completes. Record the browser name, version, OS, hardware acceleration state, CPU model, and RAM in the Environment section, and make the SC-008 row cite that Environment section. Record the observed result here (FR-014, FR-027, FR-029, SC-004, SC-005, SC-008, FR-032).
- [ ] T037 Execute `walkthrough.md` on the touch device and at 320 px and fill its results table with `Touch (320 px)` in the Device column: drag look, taps on the machine and the board (the panel opens), a tap on the plaque last because it leaves the page, portrait viewport, the device rotation check (portrait to landscape and back; the canvas refills and there is no horizontal scroll), the panel at 320 px with every service name at a font size of at least 16 CSS pixels and no horizontal scrolling, the JavaScript disabled fallback, confirming the fallback text and the shop link appear with no control hint visible, and the `Touch (320 px)` rows for the US4 board steps from quickstart step 7. Record the browser name, version, OS, hardware acceleration state, CPU model, and RAM in the Environment section, and make the SC-008 row cite that Environment section. Record the observed result here (FR-004, FR-010, FR-027, SC-008, US3, US4 scenario 5, FR-032).
- [ ] T038 Record the four measurements in the matching SC result rows of `walkthrough.md` and repeat the numbers here: cold load to first camera response on a 10 Mbit throttle (SC-001), the combined gzipped `app.js` plus `config.js` size from `npm run build -- --enforce-budget` (SC-002), the number of third-party hosts seen in the network tab kept recording from cold load through the final Plaque navigation, expected zero because only the static site origin and the configured shop address are first party (SC-003), and one first time visitor's stopwatch time to reach the shop, expected under 30 seconds (SC-007). The SC-001 row cites the Environment section of `walkthrough.md` for the recorded browser, version, OS, hardware acceleration state, CPU model, and RAM (FR-005, SC-001).
- [ ] T039 Run the final gate and record it: `cd cafe && npm run build -- --enforce-budget`, `uv run pytest` (expected 387 passing: the 384 that exist today plus the three asserts), `uv run ruff check .`, `uv run ruff format --check .`, and, from `cafe/`, the same `awk` JSDoc check as T003, so the gate fails on a missing JSDoc block. Because `awk` proves only presence, add one diff review step: read every changed `cafe/src/*.js` export and confirm each JSDoc block has an accurate `@param` for every parameter, `@returns` for every function that returns a value, and `@type` for every exported constant or array; fix any tag that names the wrong type or omits a parameter (constitution Principle 4, tasks.md preamble JSDoc rule). Record the build size and the suite count here. Add one line stating that the QR experiment stays deferred with its decision rule unchanged in `research.md` R16, that no QR and no second link exists in the built output (FR-021, FR-022), and that grepping the four `cafe/dist/` files for the six demo product names and six literal price strings from `populate_shop`, plus reading `index.html`, `styles.css`, and `config.js` for currency symbols and those same literals, confirms no product name or price appears (a demo stock count cannot be told apart from a layout value, so the names and price strings are the signals), matching SC-006's built-output wording (bare numeric layout values in `styles.css` are not product data); record the result in `walkthrough.md` (FR-006, SC-006).

**Checkpoint**: the three asserts are proven, the walkthrough has recorded results, the measurements are in one place, and the tree is ready for `/speckit.converge` on a reviewer model.

---

## Dependencies

- Phase 1 precedes everything. T002 must finish before T004, because the build needs `esbuild`.
  T003 adds the `cafe` CI job as a gate in Phase 1; that job turns green only after T004 and T009
  land and T005 to T007 exist, because `cafe/build.mjs` and `cafe/src/main.js` do not exist before
  then and the build copies the three Phase 2 files.
- Phase 2 precedes every story. T004 depends on T005, T006, and T007, because it copies those three
  files into `dist/`. T008 depends on T005 and T007 (the markup and the two data files must exist to be read). T009 and T010
  depend on T005 and T006 (the DOM anchors must exist first), and T009 also depends on T007,
  because it reads `CAFE_CONFIG` from `config.js`.
- US1 (T011 to T019) is the MVP and precedes US2, US3, and US4 in practice, because all three act
  on objects and input paths US1 creates.
- US2 (T020 to T023) depends on T012 for the interior and on T018 for activation.
- US3 (T024 to T027) depends on T016 for the look clamps and on T018 for the pointer gate. It depends on no US4 task: its independent test covers touch look, the machine and plaque taps, the Shop proxy, and the 320 px scene, all of which exist by the end of Phase 5. The board tap and Services proxy checks are verified in US4 (T033).
- US4 (T028 to T033) depends on T010 for the dialog wrappers, on T018 for the pointer and
  activation path the gate guards, and on T029 for `panelState`; T030 adds the gate itself. T033
  also runs the board tap and Services proxy checks deferred by US3.
- Task level ordering, so no task starts before its input exists: T011 and T013 depend on T009 (the boot loop and the validated `shopUrl` in the runtime state); T014 depends on T013; T017 depends on T015 and T016; T018 depends on T013, because the plaque must be registered before the raycaster can target it; T019 depends on T018, T023 on T021, T027 on T026, T030 on T015, T018, and T029, and T033 on T032.
- Phase 7 depends on all four stories. T035 precedes T036, T037, T038, and T039; T036 and T037 may run in either order, on different devices; T038 follows both because it records their numbers; T039 runs last.
- No task changes any file under `src/`, `tests/conftest.py`, or any existing test.

## No production code before analyze

This file must be complete and `git status` clean before `/speckit.analyze` runs on a reviewer
model. Nothing in Phase 1 to Phase 7 may be implemented before that report is clean, per
`docs/WORKFLOW.md` and constitution Principle 3.
