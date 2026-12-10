# Data Model: M5 3D Cafe

M5 adds **no collection, no index, no migration, no document, and no client side storage**. The
scene is a page that runs and forgets. This file therefore records what the scene does hold: the
authored constants that other implementations must agree on, the runtime state that exists only
while the page is open, and the explicit list of what is never stored.

Everything here is source, not data at rest. If a value in this file needs to change per
deployment, it is configuration (see the configuration section). If it needs to change per
visitor, it does not belong in this milestone.

## Authored constant: the Services list

`3d-cafe/src/services.js` exports one ordered array of five entries. Each entry is a plain name. No
description, no icon, no link, no id, no order field: the array position is the order.

| Position | Name |
|---|---|
| 1 | Software Engineering |
| 2 | 3D |
| 3 | Cooking |
| 4 | Games |
| 5 | VR/XR |

Rules:

- The list is authored in the scene's source and is never fetched (FR-017, US4 scenario 6).
- The panel renders one row per entry, in array order, with no sorting and no filtering.
- Assert 3 in `tests/test_cafe_scene.py` fails if the array is not exactly these five strings in
  this order.

## Authored constant: the scene configuration

`3d-cafe/src/config.js`, loaded as a classic script before the application bundle:

```javascript
window.CAFE_CONFIG = { shopUrl: "http://localhost:8000/" };
```

| Field | Type | Committed value | Replaced by |
|---|---|---|---|
| `shopUrl` | string | `http://localhost:8000/` | The deploy, from `SHOP_URL`, in `dist/config.js` only |

Rules:

- Accepted only when `new URL(value)` parses and `protocol` is `http:` or `https:` (FR-024).
- When the value is missing, empty, unparsable, or another protocol, the boot gate in `main.js`
  treats it as a failed start: `#fallback` stays visible, `#scene` stays hidden, and
  `#fallback-shop` is removed. `plaque.js` never runs, so no broken link is ever rendered.
- The committed value must itself be absolute, because assert 1 checks it (FR-031) and because a
  forgotten rewrite must still produce a working local link.

## Authored constant: geometry and camera

These numbers are the spec's fixed dimensions, plus the plan level values derived from them. All
are metres, and the units are part of the contract: a scene built at 10x scale would break every
distance in the contract.

Origin is the centre of the yard at ground level. `+x` is right when facing the trailer, `+y` is
up, `+z` points toward the visitor, so the trailer sits at negative `z`.

| Constant | Value | Source |
|---|---|---|
| Yard half width (`x`) | 6.0 | Spec assumption, 12 m by 12 m |
| Yard half depth (`z`) | 6.0 | Spec assumption, 12 m by 12 m |
| Trailer width (`x`) | 3.0 | Spec assumption |
| Trailer depth (`z`) | 2.1 | Spec assumption |
| Trailer body height | 2.45 | Spec assumption |
| Roof height above ground | 2.9 | Spec assumption |
| Hatch width | 1.1 | Spec assumption |
| Hatch sill height | 1.15 | Spec assumption |
| Eye height | 1.65 | Spec assumption |
| Services board centre height | 1.5 | Spec assumption |
| Trailer footprint | `x` in [-1.5, 1.5], `z` in [-6.0, -3.9] | Derived: yard edge to yard edge |
| Hatch centre | `x` = 0.25, `z` = -3.9 | Derived: hatch spans [-0.30, 0.80] |
| Board centre | `x` = -0.95, `y` = 1.5, `z` = -3.88 | Derived: on the wall left of the hatch, clear of it |
| Board face size | 0.80 wide, 0.50 tall | Plan level, readable from 1 m |
| Plaque centre | `x` = 0.60, `y` = 1.19, `z` = -3.74 | Derived: on the sill at the open hatch, tilted up 20 degrees |
| Plaque face size | 0.34 wide, 0.16 tall | Plan level, holds a short address line |
| Standing pose | position (0, 1.65, 3.4), looking at the hatch | Plan level, inside the yard, about 7.3 m from the plaque |
| Intro start pose | position (4.2, 1.65, 5.6), looking at the hatch | Plan level, one wide pose, ends at the standing pose |
| Intro duration | 2.5 s | FR-028 |
| Walk speed | 2.0 m/s | Plan level, a slow walk |
| Body radius | 0.35 m | Plan level, the inflated footprint margin |
| Camera pitch clamp | -85 to +85 degrees | Plan level, prevents flipping at the poles |
| Render distance | 60 m | Plan level, the yard plus sky |

Camera `y` never changes from 1.65 after the scene starts. The intro moves `x` and `z` only.

## Runtime state, never persisted

One object in `main.js` holds all of it, and the modules read it through functions. Nothing is
written to `localStorage`, `sessionStorage`, a cookie, or the URL.

| Field | Values | Changed by |
|---|---|---|
| `shopUrl` | validated absolute address, or `null` | Boot (the single FR-024 validator); read by `plaque.js` |
| `sceneState` | `BOOTING`, `INTRO`, `FREE` | Boot, intro end, any input during the intro |
| `panelState` | `CLOSED`, `EASING`, `OPEN` | Board activation, camera ease end, dialog close |
| `machineState` | `IDLE`, `PLAYING` | Machine activation, sequence end, tab hidden |
| `inputMode` | `POINTER`, `TOUCH`, `KEYBOARD` | Pointer lock, first touch, Tab focus |
| `reducedMotion` | boolean | `matchMedia("(prefers-reduced-motion: reduce)")`, live |
| `tabHidden` | boolean | `visibilitychange` |
| `pointerLocked` | boolean | `pointerlockchange` |
| `gazeTarget` | object id or null | Per frame raycast from the camera centre; set in every input mode, but no gaze highlight or label is applied while `inputMode` is `KEYBOARD` |
| `hoverTarget` | object id or null | Per frame raycast from the pointer |

Lifecycle: everything starts empty, exists while the page is open, and is gone on reload. There
is no state to migrate, seed, or reset, which is why the spec's Key Entities section says "no
stored data".

## The interaction registry

The scene's three interactive objects, named once and referenced by id from `pick.js`, `ui.js`,
and the focus proxies. Adding a fourth object means adding a row here first.

| Id | Object | Label text | Pointer feedback | Activation outcome |
|---|---|---|---|---|
| `shop-plaque` | Lit plaque at the hatch | The shop address, as text on the plaque and in the label | Gaze highlight plus label, in pointer and touch modes; in `KEYBOARD` the raycast sets `gazeTarget` with no highlight or label | Navigate the current tab to `config.shopUrl` |
| `services-board` | Board on the exterior wall | `Services` | Hover highlight plus label | Camera ease, then the panel opens |
| `espresso-machine` | Machine behind the window | `Espresso machine` | Hover highlight plus label | One machine sequence |

Rules: only `shop-plaque` navigates (FR-021, FR-022). Every other activation changes state inside
the page. The plaque and the board each have a keyboard proxy, the machine does not (FR-011).

## What is deliberately not stored

- No visitor, no session, no cookie, no analytics payload.
- No product name, price, unit, or stock number anywhere in the source, the page, or the bundle
  (FR-006, SC-006).
- No cart, no order, no reference. Those belong to the shop, not the scene.
- No service description, icon, or link.
- No second outbound address, no QR payload (the QR spike in `research.md` R16 is deferred).
- No asset file: textures are generated at load (`research.md` R3).
- No service worker, no cache, no build manifest.
