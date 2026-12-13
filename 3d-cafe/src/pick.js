import { Raycaster, Vector2, Vector3 } from "three";

const TAP_TRAVEL_PX = 10;
const TAP_MS = 200;

/**
 * Build the gaze ray, the hover ray, and the activation dispatch for clicks,
 * taps, and the keyboard proxies.
 * @param {object} ctx The runtime context owned by main.js.
 * @param {HTMLCanvasElement} canvas The scene canvas.
 * @returns {object} The picker API.
 */
export function createPicker(ctx, canvas) {
  const raycaster = new Raycaster();
  const centre = new Vector2(0, 0);
  const pointer = new Vector2();
  const projected = new Vector3();

  /** @type {Set<string>} */
  const highlighted = new Set();
  let pointerInside = false;
  /** @type {{x: number, y: number, t: number, id: number, touch: boolean, locked: boolean}|null} */
  let down = null;

  /**
   * Find the registry entry that owns a hit object.
   * @param {object} object The hit object.
   * @returns {object|null} The owning entry, or null.
   */
  function entryFor(object) {
    let node = object;
    while (node) {
      for (const entry of ctx.registry.values()) {
        if (entry.object === node) return entry;
      }
      node = node.parent;
    }
    return null;
  }

  /**
   * Cast the ray from one normalised screen point into the registry.
   * @param {number} x The normalised device x, minus one to one.
   * @param {number} y The normalised device y, minus one to one.
   * @returns {object|null} The owning registry entry, or null.
   */
  function cast(x, y) {
    if (ctx.registry.size === 0) return null;
    const targets = [];
    for (const entry of ctx.registry.values()) targets.push(entry.object);
    raycaster.setFromCamera(new Vector2(x, y), ctx.camera);
    const hits = raycaster.intersectObjects(targets, true);
    if (hits.length === 0) return null;
    return entryFor(hits[0].object);
  }

  /**
   * Convert a viewport point into normalised device coordinates.
   * @param {number} clientX The viewport x in CSS pixels.
   * @param {number} clientY The viewport y in CSS pixels.
   * @returns {Vector2} The normalised point.
   */
  function toNormalised(clientX, clientY) {
    return new Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1,
    );
  }

  /**
   * Project an object's world position into viewport pixels.
   * @param {object} object The object to place.
   * @returns {{x: number, y: number}} The viewport point.
   */
  function screenPoint(object) {
    object.getWorldPosition(projected);
    projected.project(ctx.camera);
    return {
      x: (projected.x * 0.5 + 0.5) * window.innerWidth,
      y: (-projected.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  /**
   * Apply a highlight set to every registry entry that changed.
   * @param {Set<string>} wanted The ids that should be highlighted.
   * @returns {void}
   */
  function applyHighlights(wanted) {
    for (const entry of ctx.registry.values()) {
      const should = wanted.has(entry.id);
      if (should === highlighted.has(entry.id)) continue;
      if (should) highlighted.add(entry.id);
      else highlighted.delete(entry.id);
      entry.setHighlight(should);
    }
  }

  /**
   * Drop every highlight and the label.
   * @returns {void}
   */
  function clearAll() {
    applyHighlights(new Set());
    ctx.state.gazeTarget = null;
    ctx.state.hoverTarget = null;
    ctx.ui.clearLabel();
  }

  /**
   * Run one frame of gaze and hover picking.
   * @returns {void}
   */
  function update() {
    if (ctx.isInputBlocked()) {
      clearAll();
      return;
    }

    const gazeEntry = cast(0, 0);
    ctx.state.gazeTarget = gazeEntry ? gazeEntry.id : null;

    let hoverEntry = null;
    if (ctx.state.inputMode === "POINTER" && !ctx.state.pointerLocked && pointerInside) {
      hoverEntry = cast(pointer.x, pointer.y);
    }
    ctx.state.hoverTarget = hoverEntry ? hoverEntry.id : null;

    const wanted = new Set();
    if (ctx.state.inputMode !== "KEYBOARD") {
      if (gazeEntry && gazeEntry.id === "shop-plaque") wanted.add(gazeEntry.id);
      if (hoverEntry && hoverEntry.id !== "shop-plaque") wanted.add(hoverEntry.id);
    }
    applyHighlights(wanted);

    if (ctx.state.inputMode === "KEYBOARD") {
      ctx.ui.clearLabel();
      return;
    }
    if (hoverEntry && hoverEntry.id !== "shop-plaque") {
      const at = screenPoint(hoverEntry.object);
      ctx.ui.setLabel(hoverEntry.label, at.x, at.y);
      return;
    }
    if (gazeEntry && gazeEntry.id === "shop-plaque") {
      const at = screenPoint(gazeEntry.object);
      ctx.ui.setLabel(gazeEntry.label, at.x, at.y);
      return;
    }
    ctx.ui.clearLabel();
  }

  /**
   * Activate whatever sits under a screen point, or under the gaze when the
   * pointer is locked.
   * @param {number} clientX The viewport x in CSS pixels.
   * @param {number} clientY The viewport y in CSS pixels.
   * @param {boolean} useCentre True to cast from the camera centre instead.
   * @returns {void}
   */
  function activateAt(clientX, clientY, useCentre) {
    if (ctx.isInputBlocked() || ctx.state.sceneState === "BOOTING") return;
    const entry = useCentre
      ? cast(0, 0)
      : cast(toNormalised(clientX, clientY).x, toNormalised(clientX, clientY).y);
    if (entry) ctx.ui.activate(entry.id);
  }

  canvas.addEventListener("pointerenter", () => {
    pointerInside = true;
  });

  canvas.addEventListener("pointerleave", () => {
    pointerInside = false;
    ctx.ui.clearLabel();
  });

  canvas.addEventListener("pointermove", (event) => {
    const ndc = toNormalised(event.clientX, event.clientY);
    pointer.copy(ndc);
  });

  canvas.addEventListener("pointerdown", (event) => {
    down = {
      x: event.clientX,
      y: event.clientY,
      t: performance.now(),
      id: event.pointerId,
      touch: event.pointerType === "touch",
      locked: ctx.state.pointerLocked,
    };
  });

  canvas.addEventListener("pointerup", (event) => {
    if (!down || down.id !== event.pointerId) {
      down = null;
      return;
    }
    const travel = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    const held = performance.now() - down.t;
    const locked = down.locked;
    const touch = down.touch;
    down = null;
    if (!touch && event.button !== 0) return;
    if (travel >= TAP_TRAVEL_PX || held >= TAP_MS) return;
    activateAt(event.clientX, event.clientY, locked);
  });

  canvas.addEventListener("pointercancel", () => {
    down = null;
  });

  ctx.controls.onLockChange(() => {
    ctx.ui.clearLabel();
  });

  return { update };
}
