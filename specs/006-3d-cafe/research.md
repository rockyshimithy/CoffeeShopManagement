# Research: M5 3D Cafe

Phase 0 decisions. Each entry states the decision, why it wins here, and what was rejected.
Claims that can be checked locally name the check. Claims that need a measurement say so and the
measurement is a task.

Carried in and not repeated: decision 39 (own static site, `3d-cafe/src/`, exact pin on `three`,
`esbuild` the only build dependency, `3d-cafe/dist/` the artifact, one outbound link at an absolute
URL in `config.js`), decision 40 (trailer room, authored five names, HTML panel, hover labels on
secondary objects, three source asserts plus one manual walkthrough, no browser test tool), and
decision 38 (pytest plus a written manual checklist is the project's precedent for client side
rules).

## R1. Folder shape, build, and the one place a dependency is allowed

**Decision**: `3d-cafe/package.json` is private, `"type": "module"`, and holds exactly two
`devDependencies`: `three` and `esbuild`, each written with an exact version (no `^`, no `~`), and
`three` is imported by name so `esbuild` bundles it. `3d-cafe/build.mjs` runs one esbuild build in
`iife` format, then copies `index.html`, `styles.css`, and `config.js` into `3d-cafe/dist/`.

**Rationale**: decision 39. An IIFE bundle avoids module resolution at runtime and works when the
folder is opened over `file://` or served from a subpath, which FR-002 and the "runs with no
application server" rule want. `config.js` stays outside the bundle on purpose: it is the one file
a deploy replaces (R10), so bundling it would force a rebuild per environment and break FR-023.

**Alternatives considered**: an import map plus unbundled `three` files (many requests, no
tree shaking, and a path prefix problem on subpath deploys); a CDN (forbidden by decision 39 and
FR-005); committing `node_modules` or vendored `three` source (decision 39 rejects about 2 MB of
unminified source that goes stale); Vite (a larger toolchain for one page, and decision 39 names
`esbuild`).

## R2. `three` is imported by name, and the budget is measured, not assumed

**Decision**: import only the classes used (`WebGLRenderer`, `Scene`, `PerspectiveCamera`,
`Mesh`, `MeshStandardMaterial`, and the geometry and light classes), and let `esbuild` tree shake.
`build.mjs` prints the gzipped size of `app.js`, the gzipped size of `config.js`, and their combined
sum, and with `--enforce-budget` exits non zero at 256000 bytes (250 KiB) compressed or more on that
combined sum, which is SC-002, whose budget covers those two transferred scripts.

**Rationale**: SC-002 is a hard number, so the build has to report the number that decides it,
in the same place the artifact is produced. Tree shaking helps, but the renderer pulls in most of
the core, so the honest expectation is that the bundle lands well inside 250 KB and that the
number is recorded rather than estimated. Until the first build runs, any KB figure here would be
a guess, which is why the task measures it.

**Alternatives considered**: a size check in a separate script (a second place to forget); no
budget gate (SC-002 becomes a claim); a custom minimal renderer (contradicts the milestone, which
exists to show Three.js work).

## R3. No image, font, or model assets: every texture is generated in code

**Decision**: the ground, the sky gradient, the trailer body panels, the board face, and the
plaque lettering are produced with `CanvasTexture` or flat materials in `world.js`, `plaque.js`,
and `board.js`. The build copies no images, and the page references no image.

**Rationale**: it keeps the artifact to four files, removes licensing and attribution work,
removes a fetch per texture, and makes the repo diff the only place a visual change lives. It
also removes the one thing a "no third party request" assert cannot see: an asset that silently
points at a remote host through a redirect.

**Alternatives considered**: committed JPG or PNG textures (bigger artifact, and a second source
of truth for the brand look); an HDRI environment map (megabytes, plus `RoomEnvironment` or a
loader); a GLTF model of the trailer (an authoring tool this repo does not have, and a loader
dependency).

## R4. Text on a 3D surface is a canvas, never `TextGeometry`

**Decision**: the address plaque renders its text into a 2D canvas and maps it with
`CanvasTexture`. No `FontLoader`, no typeface JSON, no `TextGeometry`.

**Rationale**: `TextGeometry` needs a typeface JSON asset, which R3 rules out and which adds a
fetch. A canvas gives exact control of the line breaks, the letter spacing, and the size that
US1 and FR-021 need, and it is the standard way to put readable text on a plane.

**Alternatives considered**: `TextGeometry` plus a bundled font (an asset and a loader for two
lines of text); an HTML label positioned over the plaque (it would not sit on the surface and
would break the "text on the plaque" reading).

## R5. One object is both the lit plaque and the exit

**Decision**: there is one plaque object at the open hatch. It is lit, it reacts to the visitor's
gaze, and it is the shop link. No separate decorative plaque sits beside the window.

**Rationale**: US1 says the visitor walks to the window, "the plaque reacts when they look at it",
and clicking it opens the shop. FR-021 says the shop entrance is a plaque on the counter at the
open hatch and that it is the scene's only outbound link. FR-022 forbids a second outbound link.
Reading US1's "lit plaque beside it" as a second, clickable object would contradict FR-021 and
FR-022. Reading it as the same object satisfies all four sentences. This is a reading, not a
change to any decision.

**Alternatives considered**: a separate decorative brand plaque plus the plaque (allowed by FR-022,
which forbids a second link rather than a second object, but it would leave US1's "clicking it"
pointing at the wrong object, and it costs a second lit object for no recorded reason).

## R6. Boot, capability gate, and the fallback are one path

**Decision**: `main.js` creates the canvas and a renderer inside `try`/`catch`, checks
`renderer.capabilities.isWebGL2` and a non null context, builds the scene, renders one frame, and
only then hides the fallback and reveals the canvas. Any throw shows the fallback and stops the
loop. The fallback markup is visible by default, so JavaScript off needs no code path at all.

**Rationale**: FR-004 wants the fallback hidden once the scene starts successfully and shown when
it cannot. Writing the hidden state into the markup would break the JavaScript off case, which
the spec's edge cases list explicitly. Hiding on the first successful frame is the only ordering
where "started successfully" is true, and it also covers a driver that fails on the first draw
rather than on renderer creation.

**Alternatives considered**: hide the fallback as soon as the script runs (shows a blank page
when creation fails later); `<noscript>` only (misses WebGL failure with JavaScript on); a loading
spinner (a fifth file and a state nobody asked for).

## R7. Input: pointer lock plus keyboard on desktop, one finger drag plus tap on touch

**Decision**: desktop look is pointer lock, requested on the first canvas click, released by
Escape. Walk is `WASD` plus the arrow keys. Touch look is one finger drag, and an interactive
object is activated on a tap. A tap is a pointer down and up inside 200 ms with less than 10 px
of movement, so a drag never fires an activation. Hover labels bind only while `inputMode` is
`POINTER`: the first touch `pointerdown` switches it to `TOUCH` and no hover label, hover
highlight, or hover raycast runs, even on a hybrid device with a fine pointer, until a later mouse
pointer down switches back. The Plaque's gaze highlight and address label (FR-021) still run in
`TOUCH`; that gaze feedback is not the hover feedback FR-015 suppresses. Gaze on the plaque is a
camera forward raycast that runs in the same loop.

**Rationale**: FR-007, FR-008, FR-014, FR-015. Pointer lock is the standard way to get relative
mouse movement with no cursor, and it is what the existing Three.js examples the milestone shows
off would use. The tap threshold is the one number that keeps look and activate from fighting on
a phone. Gaze for the plaque is what US1 asks for ("look at it"), and raycasting from the camera
centre is one call per frame with one target.

**Alternatives considered**: pointer position look, no lock (the cursor leaves the window and the
camera drifts at the frame's edges); drag look on desktop (fights the hover label and the click
target); a virtual joystick (a second UI and no requirement); hover labels on touch (FR-015 forbids
them, and a tap has no leave event to clear them).

## R8. Movement is two clamps, and there is no physics

**Decision**: `controls.js` integrates the intended position, then clamps `x` and `z` into the
yard rectangle, then pushes the position out of the trailer footprint rectangle inflated by a
0.35 m body radius. Eye height stays at 1.65 m, so `y` is never integrated. Walk speed is 2.0 m/s,
with no run, no jump, and no gravity.

**Rationale**: FR-009 asks for a bounded yard and a shell the camera never passes through. Two
axis aligned rectangles need no engine, cannot tunnel at low frame rates, and cannot jitter,
which the edge cases name. Fixed `y` matches the spec's fixed eye height and removes a whole class
of bugs (falling through the ground, climbing the counter).

**Alternatives considered**: `three-mesh-bvh` or cannon-es (a third dependency, and swept
collision for one box); raycast push back (needs a normal per hit and still tunnels on a long
frame); capsule colliders (only worth it when there are stairs or slopes).

## R9. The machine is a timeline in one function, with a state guard

**Decision**: `machine.js` holds the visual parts, one `state` value (`IDLE` or `PLAYING`), and
one `update(dt)` that advances an elapsed value through fixed stages expressed in seconds. An
activation while `PLAYING` is ignored. On the last frame the parts return to their idle values and
the state returns to `IDLE`. `visibilitychange` to hidden resets to `IDLE` immediately. Reduced
motion replaces the timeline with a single 0.35 s state change.

**Rationale**: FR-012, FR-013, and the tab edge case. A timeline in one function has one source of
truth for "is it playing", so the guard and the reset cannot disagree with the animation. Resetting
on hide is the only way "idle on return, not frozen" holds without tracking wall clock time.

**Alternatives considered**: a tween library (a third dependency for four property tracks); an
`AnimationMixer` with clips (needs an imported rig and clips, and the machine is built from
primitives); a CSS animation (cannot drive geometry); relying on `requestAnimationFrame` stopping
while hidden (it does stop, which is exactly why the elapsed value would be stale on return).

## R10. Configuration is one file, validated at load, with a committed default

**Decision**: `3d-cafe/src/config.js` assigns one object:
`window.CAFE_CONFIG = { shopUrl: "http://localhost:8000/" }`. It is copied verbatim into
`3d-cafe/dist/config.js` and loaded by a classic script tag before `app.js`. The boot gate in
`main.js` validates `CAFE_CONFIG.shopUrl` once with `new URL` (protocol `http:` or `https:`) and
stores the address, or `null`, in runtime state, so there is a single validator and no second
parse. `plaque.js` reads that stored address at load. When the boot gate rejects the value, it
treats the page as a failed start: the fallback stays visible, the scene stays hidden, and no
link is offered.

**Rationale**: FR-023 and FR-024. A file that a deploy replaces with one line is the cheapest
thing that satisfies "one build serves every environment". `new URL` plus a protocol check is the
exact test FR-024 names, where a regex would drift. The committed default is absolute, per
assert 1 (FR-031), so a forgotten rewrite still produces a working local link rather than a
relative one.

**Known tradeoff, recorded not hidden**: the fallback block's anchor ships with the committed
default href, because JavaScript off cannot read `config.js`. The boot gate in `main.js` corrects
that `href` from the validated address whenever JavaScript runs, including the WebGL unavailable
fallback. A deploy that rewrites the value and still meets a visitor with JavaScript disabled
gives that visitor the default address. The
alternative was to inline the address into `index.html` at build time, which would break FR-023
and make the build environment specific. The walkthrough records the normal case, and the deploy
check in `quickstart.md` steps 10 and 11 records the rewritten case.

**Alternatives considered**: a build time substitution of the address (a per environment build,
which FR-023 forbids); a `.env` file fetched at runtime (a request and a second format); a query
parameter (a shareable but forgeable address, and nothing in the spec suggests it).

## R11. The board opens a native `<dialog>`

**Decision**: the panel is a native `<dialog>` element, opened with `showModal()` and closed with
`close()`. The board object and the focus proxy both call one `openPanel()` that eases the camera
over 0.6 s and then opens the dialog; closing restores the camera and the scene state. Escape is
the dialog's own behaviour, the close button calls `close()`, and a click on the dialog's backdrop
area, meaning a click whose target is the dialog element and whose point lies outside its
border box, closes it.

**Rationale**: FR-018, FR-019, FR-020. `showModal()` gives `role="dialog"`, an accessible name
from `aria-label`, focus containment, and Escape handling without hand rolled key handling, which
is the accessible implementation the requirement asks for. FR-019 (movement suspended) becomes
"the scene ignores movement input while the dialog is open", which is one `if`.

**Alternatives considered**: a `div` with `role="dialog"` and manual focus trapping (reimplements
what the platform already does, and usually gets Escape or focus return wrong); a separate page
(a navigation and a blank canvas on return); a 3D plane with a texture (unreadable at 320 px).

## R12. Keyboard access uses real buttons, not a virtual cursor

**Decision**: `index.html` carries two visually hidden but focusable `<button>` elements, one
labelled "Shop" and one labelled "Services", in a container that becomes visible on focus. Tab
reaches them in DOM order, and Enter or Space calls the same activation function the click calls.
The plaque and the board are the same two actions, so no third focus target exists. The dialog's
own controls take focus while it is open.

**Rationale**: FR-011 and US3 scenario 4. Real buttons are tabbable, announce their role and
label, and activate on Enter and Space without key sniffing. They also survive a browser without
WebGL, because the container stays off-screen and both proxies stay `disabled` until the first successful frame.

**Alternatives considered**: `tabindex` on the canvas with arrow key cycling (no role, no label,
no activation semantics); invisible focusable divs with `role="button"` (the platform button gives
all of it for free); DOM overlays positioned to the 3D object (they drift with the camera and
still need activation code).

## R13. One hover label element, driven by the raycast

**Decision**: `ui.js` owns one absolutely positioned label element. `pick.js` sets its text and
position while the pointer rests on a registered object and clears it on leave, on pointer lock
release, and while the panel is open. On entering touch mode the label clears for hover purposes,
then serves gaze feedback again, so the Plaque's address label still shows in `TOUCH` (FR-021).
Only secondary objects carry hover labels; the plaque uses the same label as its "look at it"
feedback plus a lit state.

**Rationale**: FR-014 and FR-015. One element means one z index, one clear path, and no leak when
the pointer leaves the canvas quickly. This follows decision 40's "secondary objects carry hover
labels only".

**Alternatives considered**: one element per object (N elements to keep in sync); a sprite label in
3D (blurry and unselectable, and it scales with distance).

## R14. Verification: three asserts that read source, one walkthrough that records results

**Decision**: `tests/test_cafe_scene.py` holds exactly three tests, no database:

1. `3d-cafe/src/config.js` contains a `shopUrl` whose value parses as an absolute `http` or `https`
   URL, and it is not an empty string.
2. No file under `3d-cafe/src/` contains a request primitive (`fetch`, `XMLHttpRequest`, `WebSocket`,
   `EventSource`, `navigator.sendBeacon`). The only absolute `http` or `https` URLs allowed anywhere
   under `3d-cafe/src/` are the committed shop default, in exactly two places: the `shopUrl` value in
   `config.js` and the `href` of the single `#fallback-shop` anchor in `index.html` (FR-004, R10).
   Any other absolute URL, or the default in any other spot, fails. Comment lines that name a
   documentation URL are ignored.
3. `3d-cafe/src/services.js` holds exactly five names, in order: Software Engineering, 3D, Cooking,
   Games, VR/XR, taken from the name strings in the array literal, and `index.html`'s fallback lists
   the same five names.

The walkthrough lives in `walkthrough.md` with a results table, and the observed result is
recorded against the task in `tasks.md`, following `T039` in `specs/005-shop/tasks.md`. The test
module resolves its source directory from an optional `CAFE_SRC_ROOT` environment override
(default: the repository's `3d-cafe/src/`), so the negative proof in T034 runs against scratch copies
without touching the tree.

**Rationale**: FR-031 and FR-032. These three rules are decidable from the source, so pytest is
the honest tool. Parsing the array literal by regex is deliberate: it is one line of Python,
whereas executing the module would need Node in the test path, and a five string array is not
worth that.

**Alternatives considered**: running `node` from pytest to import the module (a second runtime in
the test path for a five string list); a browser test tool (deferred by decision 40); asserting
the built bundle instead of the source (the bundle is gitignored, so the assert would depend on a
build having run).

## R15. CI gets one `cafe` job, separate from lint and tests

**Decision**: `.github/workflows/ci.yml` gains a `cafe` job on `ubuntu-slim`: checkout,
`actions/setup-node` with a fixed Node version and npm cache, `npm ci` in `3d-cafe/`,
`npm run build -- --enforce-budget`, and `node --check 3d-cafe/dist/app.js`.

**Rationale**: the Python asserts read source, so a build that stops working would otherwise be
invisible until a deploy. The job needs no Docker and no Mongo, so it belongs on the cheap
runner and finishes in well under a minute. `node --check` catches a bundle that is syntactically
broken, which is the failure mode a bundler change would produce.

**Alternatives considered**: no job (a broken build ships silently); putting the build in the
existing `tests` job (it would wait behind Mongo); committing `dist/` and asserting on it (a built
artifact in git that goes stale against source).

## R16. The deferred QR experiment stays deferred, and its numbers stay recorded

**Question carried from the spec**: is a QR code at plaque scale still scannable after 3D
texturing, at the planned viewing distance?

The spec's arithmetic and shape are the record, and this plan adds only where the experiment's
output goes and what it changes:

- Run it after the milestone ships, in 30 minutes across two stages as the spec describes
  (plain HTML at 140 px and 187 px; then one plane in a 3D scene at 0.22 m with mipmaps off,
  linear and nearest filtering, scanned at 1.2 m and 0.9 m).
- Record distance, pixels per module, filter setting, success, and seconds to scan.
- Decision rule, unchanged: scans at 1.2 m under 2 seconds means the QR becomes a primary
  affordance and the plaque carries a 0.22 m code; scans only closer or only with nearest
  filtering means enlarge the plaque or keep the address primary; failure everywhere means the
  address text stays the only exit.
- The default for M5 is the spec's: the address text is the exit, no QR ships, and FR-022 stays
  true because the QR would be a second affordance for the same link rather than a second link.

Nothing in M5 depends on this experiment, which is why it is recorded here and not in
`tasks.md` as a deliverable. The task that exists is the note that keeps it from being lost:
`T039` in Phase 7 states that the spike stays deferred with this decision rule unchanged.

## What this research deliberately does not do

- No audio, no analytics, no multiplayer, no VR/XR mode, per the spec's out of scope list.
- No browser test tool, per decision 40.
- No choice of production host, which is open decision 4.
- No link from the shop back to the scene, which is M6.
- No product, price, or stock data of any kind, which is FR-006 and decision 40.
