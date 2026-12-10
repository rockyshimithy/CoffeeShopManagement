# Quickstart: M5 3D Cafe

A runnable proof that the milestone works. Run every command from the repository root. This guide
validates the behaviour in `contracts/interaction.md`; it does not repeat the field rules or the
geometry, which live there and in `data-model.md`. Implementation detail belongs in `tasks.md`.

The scene has no server, no database, and no migration. Nothing in this guide starts Django.

## Prerequisites

- Node 22 or newer, with npm. This machine has Node 26.13.1, npm 11.20.0.
- Python 3.12 (already required by the project) for the static file server and the asserts.
- A desktop browser with WebGL 2 and a phone or touch emulating browser for step 8.
- A phone with a QR capable camera is not needed. No QR ships in this milestone.

## 1. Install the build dependencies

```bash
cd 3d-cafe && npm install && cd ..
```

Expected: `3d-cafe/package-lock.json` exists, and `3d-cafe/package.json` still pins `three` and
`esbuild` to exact versions with no `^`. Only those two packages are added.

## 2. Build the artifact

```bash
cd 3d-cafe && npm run build -- --enforce-budget && cd ..
ls -la 3d-cafe/dist
```

Expected: exactly four files, `index.html`, `styles.css`, `config.js`, `app.js`, and the build
prints the gzipped size of `app.js` and `config.js` and their combined gzipped size. The build exits
non zero if that combined size is 250 KiB (256000 bytes) or more (SC-002). If it does exit non zero,
record the number and stop: do not weaken the budget.

## 3. Check the artifact is self contained

```bash
grep -n 'src=\|href=' 3d-cafe/dist/index.html
expr $(gzip -c 3d-cafe/dist/app.js | wc -c) + $(gzip -c 3d-cafe/dist/config.js | wc -c)
grep -n 'https\?://' 3d-cafe/dist/index.html 3d-cafe/dist/config.js
```

Expected: every `<script src>` and `<link href>` starts with `./`; the one absolute `href` is the
`#fallback-shop` anchor. The combined gzip count is under 256000 bytes, and the number printed by
the build is authoritative. The absolute-URL grep prints exactly
two lines, the committed `http://localhost:8000/` in `config.js` and the same value in the
`#fallback-shop` anchor (the JS-off fallback, R10). Any third line means a CDN, a font, or a texture
slipped into the authored files, and FR-005 is broken. `app.js` is covered by assert 2 over
`3d-cafe/src/`; an absolute URL inside the bundled `three` code makes no request.

## 4. Serve the artifact and open it

```bash
python3 -m http.server 8080 --directory 3d-cafe/dist
```

Open `http://localhost:8080/`. Expected: the trailer, the ground, the sky, the service window, and
the counter interior behind it, with the control hint visible (US1 scenario 1).

Then check the subpath case, which is what FR-002 is for. Stop the server, run
`python3 -m http.server 8080 --directory 3d-cafe` from the repository root, and open
`http://localhost:8080/dist/`. Expected: identical, with no 404 in the network tab.

Then resize the window to 320 px wide and back. Expected: the canvas refills, the view does not
stretch, and no horizontal scroll appears.

## 5. Walk to the plaque and leave through the shop

1. Click once in the canvas. The pointer locks, and the hint disappears (US1 scenario 2).
2. Walk with `W`. The camera stops at the yard edge and never enters the trailer (US1 scenario 3).
3. Look at the plaque. It highlights and shows the address (US1 scenario 4).
4. Click it. The browser lands on the shop home in the same tab (US1 scenario 5, SC-005).
5. Press Escape with the pointer locked. The pointer is released and the scene keeps running.

Expected: the address shown is the committed default, `http://localhost:8000/`. Start the shop on
port 8000 (`make run-dev`) for step 4 to land somewhere real.

## 6. Trigger the machine, twice, and once while hidden

Rest the pointer on the espresso machine first: it highlights and shows the label "Espresso
machine", and the label clears when the pointer leaves (FR-014).

1. Walk to the window and click the espresso machine. One sequence plays: the button moves, steam
   rises, the cup fills, the machine settles (US2 scenario 1).
2. Click again while it plays. Nothing restarts (US2 scenario 2).
3. Wait for it to settle, then click again. It plays again (US2 scenario 3).
4. Trigger it, then switch to another tab for 10 seconds and return. The machine is idle, not
   frozen (US2 scenario 4).

## 7. Open the Services board by click, tap, and keyboard, and close it three ways

Rest the pointer on the board first: it highlights and shows the label "Services", and the label
clears when the pointer leaves (FR-014).

1. Click the board. The camera eases toward it and the panel opens (US4 scenario 1).
2. Read the panel. Exactly five rows, in this order: Software Engineering, 3D, Cooking, Games,
   VR/XR (US4 scenario 2).
3. Press `W`. Nothing moves while the panel is open (US4 scenario 4).
4. Close it with the close button. The camera is free again.
5. Open it again and press Escape. It closes.
6. Open it again and click outside the panel, meaning a click whose target is the dialog element and whose point lies outside its border box, for example on the backdrop. It closes (US4 scenario 3). Then open it again and click the dialog's own padding: it stays open, because a click inside the border box is not an outside click (FR-018).
7. With the panel open, open the network tab and confirm no request was made for the five names
   (US4 scenario 6).
8. On a phone, or with device emulation set to a touch device, tap the board. The panel opens, the
   same action as a click (US4 scenario 1, the board tap check deferred by US3).
9. On the desktop with no pointer, Tab to "Services" and press Enter. The panel opens (US4
   scenario 1, the Services proxy check deferred by US3). Press Escape and confirm focus returns to
   the proxy.
10. Set the window to 320 px wide, open the panel, and confirm every service name renders at a font
    size of at least 16 CSS pixels in devtools, with no horizontal scroll (US4 scenario 5).

## 8. Check touch, keyboard, and 320 px

On a phone, or with device emulation set to a touch device:

1. Load the page. Drag one finger. The camera looks around and no hover label appears
   (US3 scenarios 2 and 3).
2. Tap the machine. It plays.
3. In portrait, the whole scene is visible with no horizontal scroll (US3 scenario 5). Rotate the
   device to landscape and back: the canvas refills with no horizontal scroll and the view keeps
   its heading.
4. Set the viewport to 320 px wide (device emulation is fine) and confirm the scene fills it with
   no horizontal scroll.
5. Tap the plaque last, because it leaves the page. The shop loads in the same tab, the same action
   as a desktop click (US3 scenario 3).

On the desktop, with no pointer:

6. Press Tab. Focus reaches "Shop" and "Services" (US3 scenario 4). Press Enter on "Shop": the
   shop loads. The Enter action on "Services" is checked in step 7, because it needs the board.

The Services proxy, the board tap, and the panel at 320 px are verified in step 7, because they
need the board and the panel that US4 adds.

## 9. Check reduced motion and the fallback

Reduced motion: turn on the operating system's reduce motion setting, reload. Expected: no
2.5 second intro, the camera starts at the standing pose, and the machine sequence is a short
state change (FR-028, US1 scenario 6, US2 scenario 5).

Cancellation: turn reduced motion off, reload, and press a movement key during the intro. Expected:
the ease stops at once and the camera is already at the standing pose. Keep the key held: the
camera keeps moving from that pose, so the cancel is honoured on the next frame and not swallowed,
and the hint stays dismissed (FR-010, FR-033). Reload and let the intro finish without touching
anything. The end pose is the same, so there is one starting position.

Fallback, WebGL off: disable hardware acceleration or WebGL in the browser, reload. Expected: the
plain text block with two lines, the five names, and the shop link, and no canvas (FR-004,
US1 scenario 7). Press Tab: neither the "Shop" nor the "Services" proxy takes focus, because both
are disabled. Press Enter: nothing happens, and the console shows no error (FR-029).

Fallback, JavaScript off: disable JavaScript, reload. Expected: the same text block and a working
shop link, with no control hint visible, and no console error (FR-004, FR-010, the spec's edge case
list). Press Tab: neither proxy takes focus, because both carry `disabled` in the markup. Press
Enter: nothing happens, and the console shows no error.

Slow device: set a 6x CPU throttle in devtools, reload, trigger the machine, open and close the
panel, and activate the plaque. Expected: every interaction completes, with no console error, even
though frames are dropped (spec Edge Cases).

## 10. Check a broken configuration hides the link

In `3d-cafe/dist/config.js`, set `shopUrl` to `""`, then reload. Expected: the fallback is shown, the canvas stays hidden, and no shop link is offered (FR-024).
Repeat with `"localhost:8000"` (not absolute) and `"ftp://example.com"`. Then rebuild
(`npm run build`) to restore the committed default.

## 11. Check the deploy rewrite

Read `shopUrl` from the deployed `3d-cafe/dist/config.js` and compare it to the
environment's shop address (`SHOP_URL`). If it still holds `http://localhost:8000/`,
record a failed deploy rewrite before changing anything.

In `3d-cafe/dist/config.js`, set `shopUrl` to the real shop address (for example
`https://shop.example.com/`), then reload. Expected: the plaque shows that address and clicking it
lands there. Only `config.js` changed; `app.js` is the same file, which is what FR-023 means by
one build serving every environment.

Record what happens with JavaScript still disabled: the fallback anchor keeps the committed
default, which is the tradeoff recorded in `research.md` R10.

With JavaScript enabled and WebGL disabled, confirm the fallback anchor shows the rewritten
address (FR-021), and record that too.

## 12. Run the source asserts and the full suite

```bash
uv run pytest tests/test_cafe_scene.py
uv run pytest
uv run ruff check . && uv run ruff format --check .
```

Expected: three asserts pass in under a second and need no database, the full suite passes with
the 384 tests that exist today plus the three, and Ruff is clean. No existing test changes.

## 13. Record the measurements the spec asks for

| Measure | How | Where it goes |
|---|---|---|
| SC-001, usable within 3 s on a mid range laptop and 10 Mbit | Throttle to 10 Mbit in devtools, reload cold, time to the first camera response, record browser, version, OS, hardware acceleration state, CPU model, and RAM | `walkthrough.md` results block |
| SC-002, compressed JS under 250 KiB (256000 bytes) | Step 2 output | `walkthrough.md` results block |
| SC-003, zero third party hosts | The network tab, kept recording from cold load through the final plaque navigation (step 5 item 4) | `walkthrough.md` results block |
| SC-007, first time visitor reaches the shop in under 30 s | Stopwatch, one run, one person | `walkthrough.md` results block |
| SC-008, one desktop and one touch browser pass | Steps 5 to 9, with browser, version, OS, and hardware acceleration state | `walkthrough.md` results block |

The walkthrough itself lives in `walkthrough.md`. Fill the results block in the same session that
runs it, and copy the outcome into the matching task in `tasks.md`.

## Full check

```bash
cd 3d-cafe && npm run build -- --enforce-budget && cd ..
uv run pytest
uv run ruff check . && uv run ruff format --check .
```

Expected: the build is inside budget, every test passes, and Ruff is clean. Any failure here is a
plan failure, not a quickstart failure.
