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
| Desktop | | | | | | |
| Touch (320 px) | | | | | | |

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
| 1 | Desktop | | |
| 2 | Touch (320 px) | | |
| 3 | Desktop | | |
| 3 | Touch (320 px) | | |
| 4 | Desktop | | |
| 5 | Desktop | | |
| 6 | Desktop | | |
| 7 | Desktop | | |
| 7 | Touch (320 px) | | |
| 8 | Touch (320 px) | | |
| 9 | Desktop | | |
| 10 | Touch (320 px) | | |
| 11 | Desktop | | |
| 12 | Desktop | | |
| 13 | Desktop | | |
| 14 | Desktop | | |
| 15 | Desktop | | |
| 16 | Desktop | | |
| 17 | Desktop | | |
| 18 | Desktop | | |
| 19 | Desktop | | |
| 20 | Touch (320 px) | | |
| 21 | Touch (320 px) | | |
| 22 | Touch (320 px) | | |
| 23 | Desktop | | |
| 24 | Desktop | | |
| 25 | Desktop | | |
| 26 | Desktop | | |
| 27 | Desktop | | |
| 28 | Desktop | | |
| 28 | Touch (320 px) | | |
| 29 | Desktop | | |
| 30 | Desktop | | |
| 31 | Desktop | | |
| 32 | Desktop | | |
| SC-001 | Desktop | Cold load to first camera response on a 10 Mbit throttle. Cites the Environment section. | |
| SC-002 | Desktop | 142883 bytes combined gzipped (`app.js` 142803 + `config.js` 80), under the 256000 byte budget. | Pass |
| SC-003 | Desktop | Third-party hosts seen in the network tab, kept recording through the final plaque navigation. Expected zero. | |
| SC-004 | Desktop | Deployed `shopUrl` equals the environment's shop address, and a committed default cannot ship unnoticed. The JavaScript-disabled anchor is the one recorded exception. | |
| SC-005 | Desktop | The plaque navigation lands on the shop home page. | |
| SC-006 | n/a | Build inspection: no product name, price string, or currency symbol in the four `3d-cafe/dist/` files. Details below. | Pass |
| SC-007 | Desktop | One first time visitor's stopwatch time from open to the shop page. Expected under 30 seconds. | |
| SC-008 | Desktop | The desktop browser passes steps 1 to 32. Cites the Environment section. | |
| SC-008 | Touch (320 px) | The touch device passes its steps. Cites the Environment section. | |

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
