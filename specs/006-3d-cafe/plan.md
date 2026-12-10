# Implementation Plan: M5 3D Cafe

**Branch**: `feature/006-3d-cafe` | **Date**: 2026-12-09 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/006-3d-cafe/spec.md`

**Note**: The spec is settled. Decisions 39 and 40 in `docs/MACRO.md` fix the deployment shape,
the room, the board, and the verification model, and this plan does not reopen them. The
decisions added here are technical and numbered R1 to R16 in [research.md](./research.md). The
Phase 5 checklist passed in the checklist phase; `checklists/requirements.md` records the result,
and `/speckit.tasks` has since produced `tasks.md`.

## Summary

One new top level folder, `3d-cafe/`, holding a static Three.js scene with no backend behind it.
`3d-cafe/src/` holds the page, the configuration value, and about ten ES modules. `esbuild` bundles
them into `3d-cafe/dist/`, which is the deploy artifact: `index.html`, `styles.css`, `config.js`,
and `app.js`. `three` is pinned to an exact version and bundled, so the built page requests
nothing from a third party at runtime.

The scene is a 3.0 m by 2.1 m trailer with a service window, the counter interior behind it, an
espresso machine, a Services board on the exterior wall, and a lit address plaque at the hatch.
The visitor walks a 12 m by 12 m yard with the keyboard, looks with the pointer, and walks to the
plaque, which is the scene's only outbound link. The Services board opens an HTML dialog listing
five authored names.

No Django code changes. No new collection, no migration, no route, no API call. The feature's
only Python is one test file with three source asserts, so the existing suite and its fixtures
are untouched.

The four hard behaviours, each with its own reason:

1. Everything is bundled, because decision 39 forbids a CDN at request time.
2. The plaque's address is re-read from `config.js` at load and validated, so one build serves
   every environment and a bad value hides the link instead of shipping a broken one (FR-023,
   FR-024).
3. The Services board is an HTML dialog, so the five names stay legible at 320 px without a
   3D text implementation (decision 40, FR-020, US4 scenario 5).
4. Movement is a clamp, not physics: a yard rectangle plus one inflated rectangle around the
   trailer footprint. That is all FR-009 asks for, and it cannot jitter or tunnel.

## Technical Context

**Language/Version**: JavaScript (ES2022 modules) in the browser, built by Node 22 or newer.
Node 26.13.1 is installed on this machine. Python 3.12 for the source asserts. The required
runtime is declared as `"engines": { "node": ">=22" }` in `3d-cafe/package.json` (T002), and the CI
`setup-node` major 22 is the enforced build runtime; no `.nvmrc` is added.

**Primary Dependencies**: `three`, pinned to one exact version at install time and recorded in
`3d-cafe/package.json` and `3d-cafe/package-lock.json`, plus `esbuild` pinned to one exact version.
Both are development dependencies: nothing resolves at runtime. This is decision 39's dependency
set and nothing is added to it (R1).

**Storage**: none. No database, no session, no cookie, no `localStorage`, no analytics. The scene
stores nothing about the visitor (FR-006, spec Key Entities).

**Testing**: three source asserts in `tests/test_cafe_scene.py`, run by the existing pytest with
no database access, plus one written manual walkthrough at `walkthrough.md` whose results block is
filled in during implementation (FR-031, FR-032, decision 40). No browser test tool, by decision
40.

**Target Platform**: any browser with WebGL 2 and JavaScript. Desktop: current Chrome, Firefox,
and Safari. Touch: current iOS Safari and Android Chrome. A browser without WebGL 2, or with
JavaScript off, gets the fallback block. The deploy host is open decision 4 and is not chosen
here.

**Project Type**: static single page site, built offline, with a bundled script.

**Performance Goals**: interactive within 3 seconds on a mid range laptop over 10 Mbit (SC-001);
under 250 KiB (256000 bytes) compressed JavaScript on a cold load, meaning `app.js` plus
`config.js` (SC-002); any dropped frame
must still let every interaction complete, checked under a 6x CPU throttle in the walkthrough; zero third-party requests (SC-003, FR-005).

**Constraints**: every asset reference is relative (FR-002). No file is fetched at runtime beyond
the page itself, `styles.css`, `config.js`, and `app.js`. Device pixel ratio is capped (FR-025).
Animation suspends while the tab is hidden (FR-026). The layout has no horizontal scroll at
320 px (FR-027, US4 scenario 5). Reduced motion skips the intro and shortens the machine (FR-028).
One outbound link exists (FR-021, FR-022).

**Scale/Scope**: one page, one yard, one trailer, two interactive 3D objects plus one plaque,
five service rows, about ten source modules and roughly 1,300 lines of JavaScript, one Python
test file, one CI job, one walkthrough document.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Gate | Status | Evidence |
|---|---|---|
| 1. Modular monolith, code under `src/apps/` | N/A | This feature adds no Django code. `3d-cafe/` is a static surface, as MACRO section 2 and decision 39 describe. Nothing is added to `INSTALLED_APPS`. |
| 1. Domain boundary rule | PASS | The scene imports nothing from any context and calls no API (FR-005, FR-006). The dependency arrow is empty, so it cannot be violated. |
| 2. Ponytail, no unneeded patterns | PASS | No framework, no state library, no tween library, no physics engine, no loader, no asset pipeline beyond `esbuild`. Two dependencies, both required by decision 39. Every rejected abstraction is in `research.md`. |
| 3. Strict SDD | PASS | Spec and clarify are done; this plan, then tasks, then a reviewer runs `/speckit.analyze` before any code. |
| 4. Type hints and tests | PASS | Principle 4's type-hint rule is stated and scoped, not reinterpreted. Scope: the Python test file `tests/test_cafe_scene.py` (T008, annotated `pathlib` helpers) and every `3d-cafe/src/*.js` module, which the `tasks.md` preamble and T007 require to carry basic JSDoc type hints on its exported bindings, the functions and the one exported array. Enforcement: an `awk` check in the `cafe` CI job (T003) and in the final gate (T039) fails when an `export` in `3d-cafe/src/*.js` has no JSDoc block ending directly above it. The check proves presence, not type correctness, because it does not read the annotations, so annotation accuracy rests on review of the diff. Domain logic: none exists (MACRO section 2, decision 40), so the unit tests covering core domain logic are the three source asserts in `tests/test_cafe_scene.py`, plus the written walkthrough for client side rules (FR-031, FR-032). Decision 40 records why a browser test tool is deferred. |
| 4. Ruff | PASS | `3d-cafe/` holds only JavaScript, so Ruff ignores it. The one new Python file must pass `ruff check` and `ruff format --check`. |
| Invariants I1 to I4 | N/A | I1 to I4 govern store scope, pools, product identity, and stock writes. This feature has no data at all, which is the strongest possible compliance and is why FR-006 is absolute. |
| Data layer rules | N/A | No model, no query, no index, no transaction, no migration. |
| Complexity justification | PASS | Two dependencies, both named by decision 39, and both recorded in Complexity Tracking with the simpler alternative that was rejected. |

**Post-design re-check**: PASS. `research.md`, `data-model.md`, and
`contracts/interaction.md` add no dependency, no server call, no stored value, and no second
outbound link. The only new moving part is a build step, which decision 39 requires. Gate 4 is
now backed by the `awk` JSDoc check in T003 and T039, which proves a block is present above every
export rather than inferring compliance from the task list.

## Complexity Tracking

| Decision | Why it is not simpler |
|---|---|
| A bundled `three` (about 150 KB compressed before code) | Decision 39. Rendering 3D needs a renderer, and a CDN would make the deploy depend on a third party at request time, which FR-005 and SC-003 forbid. |
| `esbuild` as a build dependency | Decision 39. It is one binary, one config file, and one command, and it replaces a hand written concat step plus minifier. |
| An HTML dialog for the board, not 3D text | Decision 40, plus US4 scenario 5. Legible five row text at 320 px on a textured plane would need a font atlas, a layout engine, or per row textures, all of which cost more than a `<dialog>`. |
| A separate `config.js` instead of bundling the address | FR-023. One build must serve every environment, so the value has to be replaceable without rebuilding the bundle. |
| Two rectangles for collision instead of a mesh test | FR-009 only asks that the camera never passes through the trailer and stops at the yard edge. A clamp cannot tunnel, jitter, or depend on frame rate. |

## Project Structure

### Documentation (this feature)

```text
specs/006-3d-cafe/
├── spec.md                    # Settled, 2026-12-09
├── plan.md                    # This file
├── research.md                # Phase 0 decisions, R1 to R16, including the deferred QR spike
├── data-model.md              # Authored constants, runtime state, and what is not stored
├── quickstart.md              # End to end validation guide, build to deploy check
├── walkthrough.md             # Written manual walkthrough, created by tasks.md
├── contracts/
│   └── interaction.md         # Page, config, input, interaction, and state machine contract
├── checklists/
│   └── requirements.md        # Spec quality checklist, all items pass
└── tasks.md                   # Phase 2 output, created by /speckit.tasks
```

### Source Code (repository root)

```text
3d-cafe/
├── package.json               # NEW: private, scripts, exact pins for three and esbuild
├── package-lock.json          # NEW: generated by npm install
├── build.mjs                  # NEW: esbuild bundle, copy page, css, config, size report
└── src/
    ├── index.html             # NEW: page, fallback block, hint, dialog, focus proxies
    ├── styles.css             # NEW: layout, fallback, hint, labels, dialog, 320 px rules
    ├── config.js              # NEW: committed localhost default, replaced per deploy
    ├── services.js            # NEW: the five names, in order, and nothing else
    ├── main.js                # NEW: boot, capability gate, fallback, loop, resize, pause
    ├── world.js               # NEW: ground, sky, trailer shell, hatch, counter, lighting
    ├── plaque.js              # NEW: lit address plaque, canvas text, validated link
    ├── machine.js             # NEW: espresso machine and its fixed sequence
    ├── board.js               # NEW: board object, camera ease, dialog wiring
    ├── controls.js            # NEW: keyboard walk, pointer lock, touch drag, yard clamp
    ├── pick.js                # NEW: raycast hover, gaze on the plaque, click and tap
    └── ui.js                  # NEW: hint, hover label, dialog element, focus proxies

tests/
└── test_cafe_scene.py         # NEW: the three source asserts, no database

.github/workflows/
└── ci.yml                     # CHANGED: one cafe job for build and size budget
```

**Structure Decision**: a self contained `3d-cafe/` folder at the repository root,
next to `src/` and `tests/`, because the scene deploys alone (decision 39) and must not be
reachable from the Django app. `dist/` and `node_modules/` are build outputs ignored by git by one
section in the root `.gitignore`, added in T002; there is no nested ignore file. The module split
follows one rule
only: a module owns one interactive thing or one input mode, so a reader looking for the machine
opens `machine.js` and finds all of it.

## Interaction Contract

The contract lives in [contracts/interaction.md](./contracts/interaction.md) and is the
behavioural source of truth for the four stories. It fixes the DOM anchors, the configuration
shape, the input modes, the object registry, and the three state machines (scene, machine,
panel). It contains no HTTP and no route, because the scene has neither.

## Phases

| Phase | Content | Exit |
|---|---|---|
| 1. Setup | Baseline, package, lockfile, CI job | The baseline is green and the build command exists |
| 2. Foundational | Build, page shell, styles, config, services data, boot, UI primitives, the three asserts | The page loads and the boot path runs (an empty canvas plus the hint on a capable browser with a valid address, the fallback otherwise), and the asserts pass |
| 3. US1 | World, movement, intro ease, plaque, gaze, link | A visitor walks to the hatch and leaves through the shop |
| 4. US2 | Machine and sequence | The machine plays, refuses a second click, and recovers from a hidden tab |
| 5. US3 | Touch look, tap activation, the Shop focus proxy | A phone visitor can look, tap the machine and the plaque, and a keyboard visitor can reach the shop through the Shop proxy. The board and the Services proxy action are not functional until US4, while the Services proxy itself stays focusable from Phase 2 and its activation check moves to T033 |
| 6. US4 | Board, camera ease, dialog panel, the Services proxy, and the board tap check deferred by US3 | Five names, reachable by click, tap, and the Services proxy, readable at 320 px, closing three ways |
| 7. Verification | Walkthrough document, size and timing measurements, full suite | The results block is filled in and the suite is green |

## Traceability

| Requirement | Home |
|---|---|
| FR-001 to FR-003 | `3d-cafe/build.mjs`, `3d-cafe/src/index.html`, `3d-cafe/src/world.js` |
| FR-004 | `3d-cafe/src/index.html`, `3d-cafe/src/main.js`, `3d-cafe/src/ui.js` |
| FR-005 | `3d-cafe/src/` as a whole, enforced by assert 2 in `tests/test_cafe_scene.py` and the absolute URL grep in `quickstart.md` step 3 |
| FR-006 | `3d-cafe/src/` and the built output, with the no API clause enforced by assert 2 and the product data clause by the SC-006 grep in T039 |
| FR-007, FR-008 | `3d-cafe/src/controls.js` |
| FR-009 | `3d-cafe/src/controls.js` (yard clamp plus trailer clamp) |
| FR-010 | `3d-cafe/src/ui.js` (hint) |
| FR-011 | `3d-cafe/src/ui.js` (focus proxies), `3d-cafe/src/main.js` (activation routing) |
| FR-012, FR-013 | `3d-cafe/src/machine.js` |
| FR-014, FR-015 | `3d-cafe/src/pick.js` (hover raycast, hover highlight, and label switching), `3d-cafe/src/controls.js` (the `inputMode` entry on the first touch `pointerdown` and the return to `POINTER` on a mouse down), `3d-cafe/src/main.js` (the runtime `inputMode`), `3d-cafe/src/board.js` (the board's rest and highlighted materials), `3d-cafe/src/ui.js` (the label element) |
| FR-016, FR-018 to FR-020 | `3d-cafe/src/board.js`, `3d-cafe/src/ui.js`, `3d-cafe/src/styles.css`, `3d-cafe/src/controls.js` (the FR-019 movement and look gate), `3d-cafe/src/pick.js` (the activation and hover gate), `3d-cafe/src/main.js` (the runtime `panelState` and `isInputBlocked()`) |
| FR-017 | `3d-cafe/src/services.js` (authoritative list), `3d-cafe/src/ui.js` (panel rows), `3d-cafe/src/index.html` (fallback copy) |
| FR-021, FR-022 | `3d-cafe/src/plaque.js`, `3d-cafe/src/config.js`, `3d-cafe/src/pick.js` (gaze highlight and label) |
| FR-023, FR-024 | `3d-cafe/src/config.js`, `3d-cafe/src/main.js` (single validator), `3d-cafe/src/plaque.js` (consumer) |
| FR-025, FR-026 | `3d-cafe/src/main.js` (capped pixel ratio, visibility suspend) |
| FR-027 | `3d-cafe/src/styles.css` (viewport fill, no horizontal scroll), `3d-cafe/src/main.js` (resize and orientation handler) |
| FR-028, FR-033 | `3d-cafe/src/main.js` (intro), `3d-cafe/src/machine.js` (reduced path) |
| FR-029 | Every module; verified in the walkthrough with the console open |
| FR-030, FR-031 | `3d-cafe/build.mjs`, `tests/test_cafe_scene.py` |
| FR-032 | `specs/006-3d-cafe/walkthrough.md`, results recorded in `tasks.md` |
