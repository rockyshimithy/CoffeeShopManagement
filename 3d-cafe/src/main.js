import { PerspectiveCamera, Scene, Timer, Vector3, WebGLRenderer } from "three";
import { createBoard } from "./board.js";
import { createControls } from "./controls.js";
import { createMachine } from "./machine.js";
import { createPicker } from "./pick.js";
import { createPlaque } from "./plaque.js";
import {
  createWorld,
  EYE_HEIGHT,
  HATCH_FOCUS,
  INTRO_START,
  STANDING,
} from "./world.js";
import { createUi } from "./ui.js";

const INTRO_SECONDS = 2.5;
const DT_LIMIT = 0.1;

const canvas = document.querySelector("#scene");
const fallback = document.querySelector("#fallback");
const fallbackShop = document.querySelector("#fallback-shop");
const hint = document.querySelector("#hint");
const targetShop = document.querySelector("#target-shop");
const targetServices = document.querySelector("#target-services");

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const state = {
  shopUrl: null,
  sceneState: "BOOTING",
  panelState: "CLOSED",
  machineState: "IDLE",
  inputMode: "POINTER",
  reducedMotion: motionQuery.matches,
  tabHidden: false,
  pointerLocked: false,
  gazeTarget: null,
  hoverTarget: null,
  /**
   * Whether every input path must ignore movement, look, and activation.
   * @returns {boolean} True while the panel is not closed.
   */
  isInputBlocked() {
    return this.panelState !== "CLOSED";
  },
};

/** @type {Map<string, object>} */
const registry = new Map();
/** @type {Array<function(number): void>} */
const updates = [];
/** @type {Array<function(): void>} */
const resets = [];

const ctx = {
  state,
  registry,
  scene: null,
  camera: null,
  renderer: null,
  ui: null,
  controls: null,
  isInputBlocked: () => state.isInputBlocked(),
  register(entry) {
    registry.set(entry.id, entry);
    if (ctx.ui) ctx.ui.registerAction(entry.id, entry.activate);
  },
  registerUpdate(fn) {
    updates.push(fn);
  },
  registerReset(fn) {
    resets.push(fn);
  },
};

const standing = new Vector3(STANDING.x, EYE_HEIGHT, STANDING.z);
const introStart = new Vector3(INTRO_START.x, EYE_HEIGHT, INTRO_START.z);
const hatchFocus = new Vector3(HATCH_FOCUS.x, HATCH_FOCUS.y, HATCH_FOCUS.z);

const intro = { active: false, elapsed: 0 };

/**
 * Read and validate the per-deployment shop address exactly once.
 * @returns {string|null} The address, or null when it is unusable.
 */
function readShopUrl() {
  try {
    const config = window.CAFE_CONFIG;
    if (!config || typeof config.shopUrl !== "string" || config.shopUrl.length === 0) return null;
    const parsed = new URL(config.shopUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return config.shopUrl;
  } catch {
    return null;
  }
}

/**
 * Show the plain text fallback and stop the scene, keeping the shop link that
 * was set at load. Used when the address is valid but rendering cannot start.
 * @returns {void}
 */
function showFallback() {
  state.sceneState = "BOOTING";
  hint.hidden = true;
  canvas.hidden = true;
  fallback.hidden = false;
}

/**
 * Handle an unusable shop address (FR-024): show the fallback and remove the
 * shop link, because it cannot point at a usable shop.
 * @returns {void}
 */
function failedStart() {
  state.shopUrl = null;
  showFallback();
  if (fallbackShop) fallbackShop.remove();
}

/**
 * Snap the camera to the one standing pose and hand over control.
 * @returns {void}
 */
function placeAtStanding() {
  ctx.controls.snapTo(standing, hatchFocus);
}

/**
 * Cancel the intro ease, honour the input that cancelled it, and dismiss the hint.
 * @returns {void}
 */
function cancelIntro() {
  if (state.sceneState !== "INTRO") return;
  intro.active = false;
  placeAtStanding();
  state.sceneState = "FREE";
  ctx.ui.dismissHint();
}

motionQuery.addEventListener("change", (event) => {
  state.reducedMotion = event.matches;
});

/**
 * Size the renderer and the camera to the viewport.
 * @returns {void}
 */
function resize() {
  const { renderer, camera } = ctx;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

/**
 * Boot the scene: validate the address, gate on WebGL 2, then start the loop.
 * @returns {void}
 */
function boot() {
  ctx.ui = createUi(ctx);

  const shopUrl = readShopUrl();
  if (!shopUrl) {
    failedStart();
    return;
  }
  state.shopUrl = shopUrl;
  if (fallbackShop) fallbackShop.href = shopUrl;

  try {
    ctx.renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    showFallback();
    return;
  }
  if (!ctx.renderer.capabilities.isWebGL2) {
    showFallback();
    return;
  }

  const scene = new Scene();
  const camera = new PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 60);
  camera.rotation.order = "YXZ";
  ctx.scene = scene;
  ctx.camera = camera;

  createWorld(ctx);
  ctx.controls = createControls(ctx, canvas);
  createPlaque(ctx);
  createMachine(ctx);
  createBoard(ctx);
  const picker = createPicker(ctx, canvas);

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);

  if (state.reducedMotion) {
    placeAtStanding();
  } else {
    ctx.controls.setPosition(introStart);
    ctx.controls.facePoint(hatchFocus);
    intro.active = true;
  }
  ctx.controls.update(0);

  try {
    ctx.renderer.render(scene, camera);
  } catch {
    showFallback();
    return;
  }

  canvas.hidden = false;
  fallback.hidden = true;
  ctx.ui.showHint();
  targetShop.disabled = false;
  targetServices.disabled = false;

  if (!state.reducedMotion) state.sceneState = "INTRO";
  else state.sceneState = "FREE";

  window.addEventListener("keydown", cancelIntro);
  canvas.addEventListener("pointerdown", cancelIntro);
  document.addEventListener("focusin", cancelIntro);

  const timer = new Timer();
  let running = true;
  let frameId = 0;

  /**
   * Advance one frame: intro, movement, world, picking, render.
   * @returns {void}
   */
  function frame() {
    if (!running) return;
    frameId = requestAnimationFrame(frame);
    timer.update();
    const dt = Math.min(timer.getDelta(), DT_LIMIT);

    if (intro.active) {
      intro.elapsed += dt;
      const k = Math.min(1, intro.elapsed / INTRO_SECONDS);
      const eased = k * k * (3 - 2 * k);
      ctx.controls.setPosition({
        x: introStart.x + (standing.x - introStart.x) * eased,
        z: introStart.z + (standing.z - introStart.z) * eased,
      });
      ctx.controls.facePoint(hatchFocus);
      if (k >= 1) {
        intro.active = false;
        state.sceneState = "FREE";
        placeAtStanding();
      }
    }

    ctx.controls.update(dt);
    for (const fn of updates) fn(dt);
    picker.update();
    ctx.renderer.render(scene, camera);
  }

  document.addEventListener("visibilitychange", () => {
    state.tabHidden = document.hidden;
    if (document.hidden) {
      running = false;
      cancelAnimationFrame(frameId);
      for (const fn of resets) fn();
      return;
    }
    state.reducedMotion = motionQuery.matches;
    timer.update();
    if (!running) {
      running = true;
      frame();
    }
  });

  frame();
}

boot();
