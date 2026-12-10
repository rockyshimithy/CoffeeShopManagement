# Interaction Contract: M5 3D Cafe

This is the behavioural contract for the scene. It is not an API. There is no server, no route,
no request, and no response in this feature (FR-005, FR-006). What follows is what a visitor, a
keyboard, a browser, and a deploy may each rely on.

Anything in this file that names a DOM id, an attribute, or a number is required. Anything not
named here is an implementation choice inside `3d-cafe/src/`.

## 1. Page contract

The built artifact in `3d-cafe/dist/` is exactly four files plus the folder structure:

| File | Purpose | Bundled |
|---|---|---|
| `index.html` | Markup, fallback block, hint, panel, focus proxies | No |
| `styles.css` | All styling, including the 320 px rules | No |
| `config.js` | The per deployment shop address | No, copied verbatim |
| `app.js` | The scene, with `three` inlined | Yes |

Load order in `index.html`, with every reference relative (FR-002):

```html
<link rel="stylesheet" href="./styles.css">
<script src="./config.js"></script>
<script src="./app.js" defer></script>
```

Rules:

- No `<script>` may reference a host, a protocol relative URL, or an absolute path (FR-002).
- `app.js` runs after `config.js`, so `window.CAFE_CONFIG` exists before the scene reads it.
- No file other than these four is requested at runtime before the outbound navigation to the
  shop. No font, no image, no JSON, no wasm (FR-030).
- The page declares `viewport` with `width=device-width, initial-scale=1` and no
  `user-scalable=no`.

## 2. DOM contract

These anchors are part of the contract because the CSS, the tests, and the keyboard path depend
on them. Names are fixed.

| Selector | Element | Required behaviour |
|---|---|---|
| `#scene` | `<canvas>` | Receives pointer and touch input, hidden until the first successful frame |
| `#fallback` | `<section>` | Visible by default, carries two lines of description, five service names, and the shop anchor; hidden once the scene starts |
| `#fallback-shop` | `<a>` | `href` is the committed default, corrected at load from `config.js` when JavaScript runs, removed when the value is invalid (R10) |
| `#hint` | `<p hidden>` | Hidden in the markup, so a page with JavaScript disabled never shows it beside the fallback; unhidden once after the first successful frame, then describes the controls until the first successful input, dismissible, and never shown again; stays hidden on every fallback path (FR-004, FR-010) |
| `#label` | `<div aria-live="polite">` | The single hover and gaze label; empty when nothing is targeted |
| `#panel` | `<dialog aria-label="Services">` | Opened by `showModal()`, closed by `close()` |
| `#panel-close` | `<button>` | Calls `close()` |
| `#panel-list` | `<ul>` | Exactly five `<li>` elements, in the order recorded in `data-model.md` |
| `#targets` | `<div>` | Container for the keyboard proxies; visible only while it holds focus and the scene is running. Both proxies carry `disabled` in the markup and are enabled only after the first successful frame, so on every fallback path, including JavaScript being unavailable, Tab never reaches them |
| `#target-shop` | `<button>` | Accessible name "Shop", activates the plaque action; `disabled` in the markup until the first successful frame |
| `#target-services` | `<button>` | Accessible name "Services", activates the board action; `disabled` in the markup until the first successful frame |

The canvas has no `tabindex`. Focus reaches the proxies only. `#targets` is hidden with
off-screen positioning or clipping (for example `position: fixed; left: -10000px`) and revealed
with a visible focus ring while it contains focus. `display: none`, `visibility: hidden`, and the
`hidden` attribute are forbidden on `#targets` or its buttons, because each removes both proxies
from the tab order and breaks FR-011. `disabled` on the two buttons is the one allowed removal from
the tab order. The markup sets it, and the first successful frame removes it.

## 3. Configuration contract

Input, read once at load:

```javascript
window.CAFE_CONFIG = { shopUrl: "http://localhost:8000/" };
```

| Value | Outcome |
|---|---|
| Absolute `http:` or `https:` URL | The plaque shows the address text, the link is active, clicking or tapping it navigates the current tab to that URL |
| Missing, empty, not a string, unparsable, or another protocol | The scene treats it as a failed start: `#fallback` stays visible, `#scene` stays hidden, and no shop link is offered |
| `config.js` fails to load | Same as invalid (the value is missing): a failed start, the fallback is shown, the scene stays hidden, and no shop link is offered |

Rules:

- The URL is re-read from `CAFE_CONFIG`, never hard coded in `app.js`.
- Navigation uses the current tab. `target="_blank"` and `window.open` are forbidden (FR-021).
- The plaque is the only outbound link in the page, in the markup, and in the fallback (FR-022).
  When JavaScript runs, the fallback anchor is corrected to the validated address, so both point
  at the same value and count as one link. With JavaScript disabled it keeps the committed
  default (FR-021, R10), which is the one recorded exception in SC-004.
- A comma, an empty string, a relative path, and `javascript:` are all invalid (FR-024).

## 4. Input contract

| Mode | Entered by | Look | Move | Activate | Highlight |
|---|---|---|---|---|---|
| Pointer | The first canvas click or a later mouse pointer down | Pointer lock, relative movement | `WASD` and arrow keys, 2.0 m/s | Left click | Hover on the pointer ray, plus gaze on the plaque |
| Touch | The first `pointerdown` with `pointerType: "touch"` | One finger drag | No movement control in this milestone | Tap | No hover highlight; no hover exists in this mode (FR-015). The Plaque's gaze highlight and address label (FR-021) still run |
| Keyboard | Tab reaches a proxy | None | `WASD` and arrow keys | Enter or Space on the focused proxy | Focus ring on the proxy |

Additional rules:

- Escape releases pointer lock when the panel is closed. When the panel is open, the dialog
  consumes Escape and the panel closes (FR-018).
- A tap is a pointer down and up with under 10 px of travel and under 200 ms between them. A
  longer press or a drag never activates an object, so looking around cannot fire the machine.
- While `#panel` is open, movement keys, look input (pointer look and touch drag), and object
  activation are ignored (FR-019), and no hover highlight or label is set. The keys are not
  swallowed from the dialog: the dialog owns focus.
- Hover is gated on `inputMode`, not on a media query. While `inputMode` is `TOUCH`, hover labels
  are never bound, no hover raycast runs, and no hover state is rendered, even when the device also
  has a fine pointer (FR-015). The per-frame gaze raycast and the Plaque's gaze highlight and address label are not hover and keep running in `TOUCH` (FR-021). A later mouse pointer down returns `inputMode` to `POINTER` and hover
  resumes.
- Every input mode dismisses `#hint` on the first successful input and leaves it dismissed for the
  rest of the page's life (FR-010).

## 5. Interaction registry

| Id | Gaze or hover | Activate | Result | Repeatable |
|---|---|---|---|---|
| `shop-plaque` | Gaze highlight plus address label, in pointer and touch modes | Click, tap, Enter on `#target-shop` | `location.assign(config.shopUrl)` in the same tab | Yes, it leaves the page |
| `services-board` | Highlight plus "Services" label | Click, tap, Enter on `#target-services` | Camera eases 0.6 s to face the board, then `#panel.showModal()` | Yes, after the panel closes |
| `espresso-machine` | Highlight plus "Espresso machine" label | Click or tap only | One machine sequence, then idle | Yes, after the sequence ends |

Rules:

- A hidden or invalid plaque target does not highlight, does not label, and does not navigate.
- Activation outside these three ids does nothing, and nothing else in the scene is a link.

## 6. State machines

### Scene

| State | Entered by | Input | Leaves on |
|---|---|---|---|
| `BOOTING` | Page load | Ignored | First successful frame, to `INTRO`, or to the fallback on any error |
| `INTRO` | First frame | Any key, click, tap, or focus move cancels the ease and snaps the camera to the standing pose; the cancelling input is honoured on the next frame, never swallowed | The ease ending, or a cancel, both to `FREE` (FR-033) |
| `FREE` | Intro end or cancel | Full control | Nothing; the panel and the machine are substates |
| Fallback (terminal outcome) | Renderer creation or first draw failed | The page is static | Nothing |

Fallback is a terminal outcome, not a `sceneState` value. `sceneState` in `data-model.md` holds
only `BOOTING`, `INTRO`, `FREE`.

A cancel is honoured, not consumed. The key, click, tap, or focus move that cancels the `INTRO`
ease takes effect on the next frame: a held movement key moves the camera from the standing pose,
and the cancel still dismisses `#hint` once (FR-010, FR-033).

Reduced motion removes the `INTRO` state: the camera starts at the standing pose and
`sceneState` goes from `BOOTING` to `FREE` (FR-028).

### Machine

| State | Entered by | Activation | Leaves on |
|---|---|---|---|
| `IDLE` | Load, sequence end, tab hidden, reduced motion end | Starts the sequence, to `PLAYING` | Nothing |
| `PLAYING` | Activation from `IDLE` | Ignored (FR-013) | The sequence's own end, to `IDLE` |

A `visibilitychange` to hidden while `PLAYING` returns the parts to their idle values and sets
`IDLE` at once. On return, the machine is idle, never mid sequence.

### Panel

| State | Entered by | Movement and activation | Leaves on |
|---|---|---|---|
| `CLOSED` | Load, any close | Allowed | Board activation, to `EASING` |
| `EASING` | Board activation | Ignored | The ease ending, to `OPEN` |
| `OPEN` | Ease end | Ignored (FR-019) | Close control, Escape, or a click outside the panel, meaning a click whose target is the dialog element and whose point lies outside the dialog's border box, to `CLOSED` |

The outside-click path tests two things, not one. It closes only when `event.target` is the dialog
element and the click point is outside `dialog.getBoundingClientRect()`. A click that targets the
dialog but lands inside that rectangle, such as a click on the dialog's own padding, is ignored
(FR-018).

On every close, `panelState` becomes `CLOSED` at the close event itself, before the camera return
ease starts, so movement and look input are allowed from that moment. The camera then eases back
to the pose it held when the board was activated. Any movement or look input during that ease
cancels the remainder and is honoured on the next frame, so a key held during the close is never
lost.

## 7. Camera and movement contract

- Eye height is 1.65 m and never changes after the scene starts.
- The camera position is clamped to the yard: `x` in [-6.0, 6.0], `z` in [-6.0, 6.0].
- The camera is pushed out of the trailer footprint inflated by 0.35 m:
  `x` in [-1.85, 1.85], `z` in [-6.35, -3.55]. Since the trailer sits on the yard's far edge, the
  push is always along `+z`.
- Pitch is clamped to [-85, +85] degrees. Yaw is unbounded and wraps.
- Movement speed is 2.0 m/s in the camera's horizontal plane. Diagonal input is normalised, so a
  corner is not faster than a straight line.
- Frame rate dependence is not allowed: distance is `speed * dt`, with `dt` clamped to 0.1 s so a
  tab that resumes after a stall cannot teleport the camera through the trailer.
- The intro eases from (4.2, 1.65, 5.6) to (0, 1.65, 3.4) over 2.5 s and faces the hatch
  throughout. Cancelling snaps to the end pose, never to a mid point (FR-033).

## 8. Rendering and resilience contract

- `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`, re-applied on `resize` and
  `orientationchange` before the renderer is sized (FR-025).
- The renderer is sized to the viewport, the camera aspect is updated, and `resize` plus
  `orientationchange` both trigger it. No horizontal scrolling at any width, checked at 320 px
  (FR-027).
- On `visibilitychange` to hidden: the loop stops, and the machine resets. On return: the loop
  restarts and the clock is reset before the next frame, so no `dt` accumulates.
- The first frame is rendered before `#fallback` is hidden. A failure shows the fallback instead.
- Reduced motion, read live: the intro is skipped, and the machine uses a 0.35 s state change
  rather than the timeline (FR-028).
- The console must be free of errors during the walkthrough (FR-029). A single expected warning
  about a software WebGL fallback is not an error, and if it appears it is recorded.

## 9. Fallback contract

`#fallback` is visible without JavaScript and until the first successful frame. It contains:

1. Two lines describing the scene.
2. The five service names, as text.
3. One anchor to the shop, `id="fallback-shop"`, unless FR-024 removes it for an invalid address.

It is not a modal, not an error dialogue, and it never covers a running scene. Once hidden it
stays hidden: a later render error does not bring it back, because the visitor has already seen a
working scene. An invalid shop address (FR-024) is treated as a failed start, so the fallback is never hidden in that case and the scene never runs.

## 10. Source invariants checked by the suite

`tests/test_cafe_scene.py` fails the build when any of these stops being true (FR-031):

1. The committed `shopUrl` is an absolute `http` or `https` URL and not empty.
2. No file in `3d-cafe/src/` contains `fetch(`, `XMLHttpRequest`, `WebSocket`, `EventSource`, or
   `navigator.sendBeacon`. The only absolute `http` or `https` URLs allowed in `3d-cafe/src/` are the
   committed shop default, in exactly two places: the `shopUrl` value in `config.js` and the `href`
   of the single `#fallback-shop` anchor in `index.html` (FR-004, R10). Any other absolute URL fails.
   Comment lines are ignored.
3. `3d-cafe/src/services.js` holds exactly five names in the recorded order, and the fallback markup in `index.html` lists the same five names.

## 11. Out of contract

- No QR code, no second link, no link back to the scene (deferred in `research.md` R16, M6).
- No product, price, or stock data, in any form.
- No browser test tool. The walkthrough in `walkthrough.md` is the record.
- No audio, analytics, multiplayer, or VR/XR mode.
- No host choice. A deploy replaces `config.js` and serves the four files.
