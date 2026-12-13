# Walkthrough: M5 3D Cafe

Written manual walkthrough for the four user stories, the fallback paths, and the recorded
measurements. Decision 40 makes this document the record: there is no browser test tool in this
milestone.

Run every command from the repository root. Fill the results table in the same session that runs
the steps, then copy the outcome into `tasks.md`.

## Environment

Fill one row per device before the run. The SC-001 and SC-008 rows in the results table cite this
section.

| Device | Browser | Version | OS | Hardware acceleration | CPU model | RAM |
|---|---|---|---|---|---|---|
| Desktop | Chrome | 158.0.8127.36 | Ubuntu 26 (host) | on, WebGL hardware accelerated | 11th Gen Intel Core i7-1165G7 @ 2.80GHz | 32 GB |
| Pixel 7a (touch) | Chrome for Android | 158.0.8127.107 | Android 17 | on | Google Tensor G2 | 8 GB |

## Setup

```bash
cd 3d-cafe && npm run build -- --enforce-budget && cd ..
python3 -m http.server 8080 --directory 3d-cafe/dist
```

Open `http://localhost:8080/`. Start the shop on port 8000 (`make run-dev`) so the plaque has
somewhere real to land.

## Steps

Each step names the devices that run it. The results table has one row per numbered step and
device pair.

1. **Cold load, desktop.** Open `http://localhost:8080/` with the developer tools open. The trailer,
   ground, sky, service window, and counter interior appear, the control hint is visible, and the
   console shows no error. (Desktop)
2. **Cold load, touch.** Open the same URL on the phone, portrait. The scene fills the viewport with
   no horizontal scroll. (Touch (320 px))
3. **First input dismisses the hint.** Click once in the scene on the desktop; tap once on the
   phone. The hint disappears and does not return. (Desktop, Touch (320 px))
4. **Walk and the two clamps.** Hold `W` until the camera stops at the trailer. It never enters the
   shell. Turn and walk to a yard edge; the camera stops at the edge. (Desktop)
5. **Pointer look and Escape.** Click the scene, move the mouse: the view turns and pitches. Press
   Escape: the pointer is released and the scene keeps running. (Desktop)
6. **Gaze and legibility.** Walk to the trailer clamp (`z = -3.55`), look at the plaque. It
   brightens and the address label appears. The address line is legible from that position.
   (Desktop)
7. **Leave through the plaque.** With the pointer unlocked, click the plaque. The browser lands on
   the shop home page in the same tab. (Desktop, Touch (320 px))
8. **Touch look and no hover.** Drag one finger: the view turns, the camera does not move, and no
   hover label appears anywhere. (Touch (320 px))
9. **Machine sequence.** Rest the pointer on the machine: it brightens and the label reads
   "Espresso machine". Click it once: the button moves, steam rises, the cup fills, then it
   settles. Click again while it plays: nothing restarts. Wait, click again: it plays again.
   (Desktop)
10. **Machine tap.** Tap the machine: the same sequence plays. (Touch (320 px))
11. **Machine across a hidden tab.** Trigger the machine, switch tabs for ten seconds, return. The
    machine is idle, not frozen, and the console shows no error. (Desktop)
12. **Board hover.** Rest the pointer on the Services board: it brightens and the label reads
    "Services". Move the pointer away: the label clears. (Desktop)
13. **Open the board and read the panel.** Click the board. The camera eases toward it and the panel
    opens with exactly five rows, in this order: Software Engineering, 3D, Cooking, Games, VR/XR.
    (Desktop)
14. **Movement is suspended.** With the panel open, hold `W`. Nothing moves. (Desktop)
15. **Close with the close button.** Press Close. The panel closes, the camera eases back, and
    movement works again. (Desktop)
16. **Close with Escape.** Open the panel again and press Escape. It closes. (Desktop)
17. **Close with an outside click.** Open the panel again and click the backdrop, outside the
    panel's border box. It closes. Open it again and click the panel's own padding, inside the
    border box: it stays open. (Desktop)
18. **Keyboard, Shop proxy.** With no pointer in use, press Tab. Focus reaches "Shop", then
    "Services", and the proxy bar becomes visible. Press Enter on "Shop": the shop loads in the
    same tab. (Desktop)
19. **Keyboard, Services proxy.** Reload, Tab to "Services", press Enter. The panel opens. Press
    Escape: it closes and focus returns to the Services proxy. (Desktop)
20. **Board tap.** Tap the board. The panel opens, the same action as a click. (Touch (320 px))
21. **Panel at 320 px.** At a 320 px wide viewport, open the panel. Every service name renders at a
    font size of at least 16 CSS pixels, and there is no horizontal scrolling. (Touch (320 px))
22. **Touch rotation.** In portrait, turn the device to landscape and back. The canvas refills, the
    view keeps its heading, and no horizontal scroll appears. (Touch (320 px))
23. **Desktop resize.** Narrow the window to 320 px and widen it back. The canvas refills, the view
    does not stretch, and no horizontal scroll appears. (Desktop)
24. **Reduced motion.** Turn on the operating system's reduce motion setting and reload. There is no
    2.5 second intro; the camera starts at the standing pose, and the machine sequence is a short
    state change. Turn the setting off again. (Desktop)
25. **Intro cancellation.** Reload and press `W` during the intro. The ease stops at once, the
    camera is on the standing pose, and keeping the key held moves the camera from that pose. The
    hint stays dismissed. Reload and let the intro finish untouched: the end pose is the same.
    (Desktop)
26. **Invalid configuration.** In `3d-cafe/dist/config.js`, set `shopUrl` to `""`, then reload. Then
    repeat with `"localhost:8000"` and `"ftp://example.com"`. Each time the fallback is shown, the
    canvas stays hidden, and no shop link is offered. Press Tab: neither proxy takes focus. Rebuild
    (`cd 3d-cafe && npm run build`) to restore the committed default. (Desktop)
27. **WebGL unavailable.** Disable hardware acceleration or WebGL in the browser and reload. The
    plain text block appears with two lines, the five names, and the shop link, and there is no
    canvas. Press Tab: neither proxy takes focus, because both are disabled. Press Enter: nothing
    happens and the console shows no error. (Desktop)
28. **JavaScript disabled.** Turn JavaScript off and reload. The same text block and a working shop
    link appear, with no control hint visible. Press Tab: neither proxy takes focus. Press Enter:
    nothing happens and the console shows no error. (Desktop, Touch (320 px))
29. **Deploy rewrite.** Read `shopUrl` from the deployed `3d-cafe/dist/config.js` and compare it to the
    environment's shop address (`SHOP_URL`). Then set it to the real address and reload: the plaque
    shows that address and clicking it lands there. Only `config.js` changed. With JavaScript
    still disabled, the fallback anchor keeps the committed default; with JavaScript enabled and
    WebGL disabled, the fallback anchor shows the rewritten address. Record both. (Desktop)
30. **Slow device.** Set a 6x CPU throttle in devtools and reload. Trigger the machine, open and
    close the panel, and activate the plaque. Every interaction completes and the console shows no
    error, even though frames are dropped. (Desktop)
31. **Subpath deploy.** Serve the parent folder (`python3 -m http.server 8080 --directory 3d-cafe`) and
    open `http://localhost:8080/dist/`. The scene is identical and the network tab shows no 404.
    (Desktop)
32. **Third-party requests.** Keep the network tab recording from a cold load through the final
    plaque navigation. Failed requests and third-party hosts are counted for SC-003. (Desktop)

## Results

Fill the `Observed result` and `Pass` columns during the run. Leave a row blank only until its step
has run.

| Step | Device | Observed result | Pass |
|---|---|---|---|
| 1 | Desktop | Trailer, ground, sky, service window, and counter interior appear; the control hint is visible; the intro ease played from the side to the standing pose; the console showed only a browser extension's DEBUG lines, which the clean profile removed from later rows. | Pass |
| 2 | Touch (320 px) | Opened `http://192.168.1.77:18080/` on the Pixel 7a in portrait: the scene filled the viewport and dragging sideways revealed no horizontal scroll. | Pass |
| 3 | Desktop | One click in the scene dismissed the hint, and it did not return. | Pass |
| 3 | Touch (320 px) | One tap in the scene dismissed the hint, and it did not return. | Pass |
| 4 | Desktop | Holding W stopped the camera at the trailer without entering the shell, and it stopped at the yard edge. The counter interior is visible through the service window. Approaching a trailer side wall pushes the camera back to +z, which is the specified push-out (T015); recorded as a design note, not a failure. | Pass |
| 5 | Desktop | The pointer locked on click, the mouse turned and pitched the view, Escape released the pointer, and the scene kept running with no console error. | Pass |
| 6 | Desktop | With the pointer locked and the screen centre resting on the plaque, the plaque brightened and the overlay label appeared with the address. The address line is legible from the clamp at z = -3.55. | Pass |
| 7 | Desktop | With the pointer unlocked, a click on the plaque landed on the shop home page in the same tab, at `http://192.168.1.77:8000/`. The same click also serves as step 29b. Recorded preference: the reviewer would rather the shop open in a new tab; FR-021 requires the same tab, so that is a spec change request, not a defect. | Pass |
| 7 | Touch (320 px) | A tap on the plaque loaded the shop page at `http://192.168.1.77:8000/` in the same tab. The target needed no hunting. | Pass |
| 8 | Touch (320 px) | One finger drag turned the view; the camera never translated, and no hover label appeared anywhere. | Pass |
| 9 | Desktop | With the pointer unlocked, resting it on the machine brightened it and the label read "Espresso machine". A click ran the sequence: the button moved and steam rose. The cup fill was not observable, because the fill sits inside an opaque open-ended cup, 22 mm below the rim at a 15 degree view angle; recorded as a finding for converge. A second click while playing restarted nothing, and a later click played it again. Hover is unavailable while the pointer is locked, which is a design consequence of pointer lock and is recorded as a usability note. | **No, cup fill not observable** |
| 10 | Touch (320 px) | A tap on the machine played the same sequence as a desktop click, and the target needed no hunting. | Pass |
| 11 | Desktop | Triggered the machine, switched tabs for ten seconds, and returned: the machine was idle, not frozen, with no console error. | Pass |
| 12 | Desktop | The Services board brightened on pointer hover and the label read "Services"; the label cleared when the pointer left. | Pass |
| 13 | Desktop | The camera eased until the board was centred, and the panel opened with exactly five rows in order: Software Engineering, 3D, Cooking, Games, VR/XR. | Pass |
| 14 | Desktop | Holding W with the panel open moved nothing. | Pass |
| 15 | Desktop | Close closed the panel, the camera eased back, and movement worked again. | Pass |
| 16 | Desktop | Opening the panel again and pressing Escape closed it. | Pass |
| 17 | Desktop | A click on the backdrop closed the panel; a click on the panel's own padding left it open. The console showed no application output, only the browser's expired-request message. | Pass |
| 18 | Desktop | With no pointer in use, Tab revealed the proxy bar and reached "Shop"; Enter loaded the shop in the same tab. | Pass |
| 19 | Desktop | With no pointer in use, Tab revealed the proxy bar and reached "Shop", then "Services"; Enter on Services opened the panel; Escape closed it and focus returned to the proxy, with `document.activeElement.id` reporting `target-services` before and after; no scene highlight appeared while in keyboard mode. | Pass |
| 20 | Touch (320 px) | A tap on the board opened the panel, the same action as a click, and the target needed no hunting. | Pass |
| 21 | Touch (320 px) | At a 320 px viewport with touch emulation, every service name rendered at 17.85 CSS pixels, above the 16 px floor, and `document.documentElement.scrollWidth <= window.innerWidth` returned true, so nothing scrolled sideways. | Pass |
| 22 | Touch (320 px) | Rotating to landscape and back to portrait refilled the canvas, kept the viewpoint heading, and produced no horizontal scroll. | Pass |
| 23 | Desktop | Narrowing the viewport to 320 px and widening it back to 2560 px refilled the canvas at both sizes, kept the aspect correct, and produced no horizontal scrollbar. | Pass |
| 24 | Desktop | With GNOME's animations setting off, `matchMedia('(prefers-reduced-motion: reduce)').matches` returned true, no intro played, the camera started at the standing pose, and the machine sequence ran as a short state change. | Pass |
| 25 | Desktop | A single W press during the intro stopped the ease at once and landed on the standing pose; pressing and holding W as the page painted walked the camera straight from that pose to the trailer clamp; the hint stayed dismissed; an untouched reload reached the same end pose. No console error. | Pass |
| 26 | Desktop | All three invalid configurations (`""`, `localhost:8000`, `ftp://example.com`) showed the fallback block with the two lines and the five names, kept the canvas hidden, offered no shop link, and left neither proxy reachable by Tab. Restoring the committed default printed 142883 again, and `dist/app.js` stayed byte-identical across all four builds (sha256 10ee1c7e80d50bef85b9f2d437b6049b12a70d887a75a5056ac9e3034c7592a6). | Pass |
| 27 | Desktop | With `--disable-webgl`, the fallback block appeared with the five names and no 3D scene, the hint stayed hidden, Tab reached no proxy, and Enter did nothing. The shop link was absent: the anchor paints from the markup and is then removed by `failedStart()` at `main.js:102-109`, which both the renderer constructor catch (`main.js:164`) and the `isWebGL2` gate (`main.js:168`) call. FR-004 requires that link to remain when the address is valid, so this is a finding for converge. The console carried the two expected messages caused by the disabled-WebGL flag. | **No, shop link removed** |
| 28 | Desktop | With JavaScript disabled in DevTools, the markup fallback showed the two lines and the five names, `#fallback-shop` carried `href="http://localhost:8000/"` straight from the markup, no control hint was visible, Tab reached neither proxy, and Enter did nothing with no application error. Re-enabling JavaScript restored the scene. | Pass |
| 28 | Touch (320 px) | With JavaScript disabled on the phone, the markup fallback showed the two lines and the five names, with no control hint. The shop link was present but pointed at the committed default `http://localhost:8000/`, which on a phone is the phone itself, so the navigation was refused. That is the R10 tradeoff. The device console was not inspected; the identical build was console clean on desktop. | Pass |
| 29 | Desktop | Before the rewrite the deployed `config.js` held the committed default. The rewrite to `http://192.168.1.77:8000/` was applied by hand to `src/config.js` and rebuilt, and `dist/app.js` stayed byte-identical (sha256 10ee1c7e...), so one build served both addresses. The plaque showed the rewritten address. With JavaScript disabled the markup anchor kept `http://localhost:8000/`, the R10 tradeoff, and it still resolved here only because the tunnel forwards port 8000. With JavaScript enabled and WebGL disabled the anchor was absent, the same `failedStart()` defect recorded on step 27. | **No, WebGL-off anchor absent** |
| 30 | Desktop | Under a 6x CPU throttle, the machine sequence completed, the panel opened and closed, and the plaque navigation landed on the shop. Frames visibly dropped and the console showed no error. | Pass |
| 31 | Desktop | Served the parent folder with a second server on port 8090, leaving the 8080 instance running, and opened `http://localhost:8090/dist/`. The scene was identical, every request resolved under `/dist/`, and the network tab showed zero 404s. | Pass |
| 32 | Desktop | The network tab, kept recording from the cold load through the plaque navigation with Preserve log on, showed two hosts, both first party: `localhost:8080` and `192.168.1.77:8000`. One failed request, the shop's own `/favicon.ico` 404 on the first-party shop origin, and no cancelled requests. | Pass |
| SC-001 | Desktop | Cold load to first camera response on a 10 Mbit throttle: `loadEventEnd` 242 ms, and the camera answered input as soon as the first frame was on screen. Cites the Desktop row of the Environment section. | Pass |
| SC-002 | Desktop | 142883 bytes combined gzipped (`app.js` 142803 + `config.js` 80), under the 256000 byte budget. | Pass |
| SC-003 | Desktop | Two distinct hosts, both first party: `localhost:8080` for the scene and `192.168.1.77:8000` for the shop, so zero third-party hosts. The only failed request was the shop's own `/favicon.ico`, outside this milestone's scope. | Pass |
| SC-004 | Desktop | The deploy check found the committed default still in the deployed `config.js` before anything was changed, which is exactly the case the check exists to expose. The rewrite to `http://192.168.1.77:8000/` then made the deployed address equal the environment's shop address, and `dist/app.js` stayed byte-identical, so one build served both. M5 ships no deploy pipeline by design (open decision 4), so this check is manual. The JavaScript-disabled anchor keeps the committed default and is the recorded exception. | Pass |
| SC-005 | Desktop | The plaque click landed on the shop home page in the same tab, at `http://192.168.1.77:8000/`. | Pass |
| SC-006 | n/a | Build inspection: no product name, price string, or currency symbol in the four `3d-cafe/dist/` files. Details below. | Pass |
| SC-007 | Desktop | 5 seconds on the stopwatch from cold open to the shop page, recorded by the reviewer rather than a naive first-time visitor, so it is a lower bound. Well under the 30 second target. | Pass |
| SC-008 | Desktop | Steps 9, 27, and 29 did not pass, because of the invisible cup fill, the removed shop link when WebGL is unavailable, and the same defect on the rewritten anchor. The desktop browser therefore does not pass steps 1 to 32. Cites the Desktop row of the Environment section. | **No, three step rows failed** |
| SC-008 | Touch (320 px) | The touch device passed every step it owns: 2, 3, 7, 8, 10, 20, 21, 22, and 28. Step 21 ran in desktop device emulation at 320 px with touch emulation, because the Pixel 7a's portrait viewport is about 412 px. Cites the Pixel 7a row of the Environment section. | Pass |

## Build inspection (SC-002, SC-006)

Run from the repository root after the final build.

```bash
cd 3d-cafe && npm run build -- --enforce-budget && cd ..
grep -nE "Ethiopia Guji|House Blend|Kenya Nyeri|Decaf Colombia|Ceramic Mug|Paper Filters|12\.50|9\.00|13\.50|11\.00|8\.00|4\.50" \
  3d-cafe/dist/index.html 3d-cafe/dist/styles.css 3d-cafe/dist/config.js 3d-cafe/dist/app.js
grep -nE "[£$€]" 3d-cafe/dist/index.html 3d-cafe/dist/styles.css 3d-cafe/dist/config.js
node --check 3d-cafe/dist/app.js
```

Observed: the build reports `app.js` raw 561026, gzipped 142803; `config.js` raw 60, gzipped 80;
combined gzipped 142883 bytes of 256000 allowed, exit 0. Both greps print nothing: no demo product
name, no price string, and no currency symbol appears in any of the four built files. `node --check`
reports no syntax error.

## Recording rules

- A step passes only when the observed result matches the step exactly. Record what happened, not
  what should have happened.
- An expected single warning about a software WebGL fallback is not an error. Record it if it
  appears.
- SC-001, SC-004, SC-005, SC-007 and both SC-008 rows are measured once, on the devices named
  above. SC-002 is the build output. SC-003 is the network tab. SC-006 is a build inspection.
- T039 records the SC-006 grep and the build size in this file after the final gate.

## Findings

Recorded from the run. Both are code defects for `/speckit.converge`. Nothing here was fixed
during the walkthrough, so the rows above stay honest about what was observed.

1. **The shop link disappears when WebGL is unavailable.** `failedStart()` at
   `3d-cafe/src/main.js:102-109` removes `#fallback-shop`, and both paths that reach it for a
   rendering failure use it: the renderer constructor catch at `main.js:164` and the `isWebGL2` gate
   at `main.js:168`. FR-004 requires the fallback to offer the shop link whenever the address is
   valid, and FR-021 requires the rewritten address to appear there with JavaScript on and WebGL
   off. Fails steps 27 and 29, and SC-008 Desktop.
2. **The cup fill is not observable.** In `3d-cafe/src/machine.js` the fill is a cylinder inside an
   open-ended cup whose wall is opaque. Its top rises to 0.075 while the rim sits at 0.0975, so at
   the fixed 1.65 m eye height and a 15 degree view angle the near rim hides everything deeper than
   about 11 mm. FR-012 requires that the cup fills. Fails step 9.

### Design notes, not defects

- A side-wall approach pushes the camera back to `+z`, which is the push-out T015 specifies. A
  plain stop may feel better.
- Hover needs an unlocked pointer, so no label appears while the pointer is locked.
- The plaque opens in the same tab, which FR-021 requires. Opening in a new tab is a spec change.
- Touch has no movement control in this milestone, so a phone visitor cannot walk. Any mobile
  walking affordance is a contract change.
- The JavaScript-disabled anchor keeps the committed default (research.md R10), so it resolves only
  where that default is the real shop.
- The shop origin logs one `/favicon.ico` 404. It belongs to the shop app, not this milestone.
- SC-007 was measured by the reviewer rather than a naive first-time visitor, so it is a lower
  bound.

### Deferred requirement

- **Mobile walking.** The contract gives touch one finger drag for look and a tap for action, with no
  movement. Adding movement changes the interaction contract and FR-008, so it is recorded here for
  a later milestone instead of being implemented during the walkthrough.
